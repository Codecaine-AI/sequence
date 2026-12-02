// The browser check of the DrawSequence Mount and of the React mount entry
// (SequenceViewer). Mounts never run on the test host, so this bundles a page
// with Bun, serves it on a free local port and drives it in Chromium.
//
// It proves: the Mount draws the diagram and follows new props in place; two
// mounts keep their own marker ids; unmount leaves no DOM nodes, event
// listeners, timers or text-measure listeners behind, over many cycles; and
// the Effect UI tree's fibers all end when its Scope closes.
import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type Browser, type Page } from "playwright"

import type { DrawSequence } from "./SequenceDiagram.ts"

const here = dirname(fileURLToPath(import.meta.url))
const src = join(here, "..")
// Under node_modules, so the page's bare imports resolve from the workspace.
const work = join(here, "../../node_modules/.sequence-browser-check")

const probes = `
const live = new Map();
const ids = new WeakMap();
let nextId = 0;
const keyOf = (type, listener, options) => {
  if (listener === null || (typeof listener !== "function" && typeof listener !== "object")) return undefined;
  let id = ids.get(listener);
  if (id === undefined) ids.set(listener, (id = ++nextId));
  const capture = typeof options === "boolean" ? options : !!(options && options.capture);
  return type + "|" + id + "|" + capture;
};
const add = EventTarget.prototype.addEventListener;
const remove = EventTarget.prototype.removeEventListener;
EventTarget.prototype.addEventListener = function (type, listener, options) {
  const key = keyOf(type, listener, options);
  if (key !== undefined && !(typeof AbortSignal !== "undefined" && this instanceof AbortSignal)) {
    let set = live.get(this);
    if (set === undefined) live.set(this, (set = new Set()));
    set.add(key);
  }
  return add.call(this, type, listener, options);
};
EventTarget.prototype.removeEventListener = function (type, listener, options) {
  const key = keyOf(type, listener, options);
  if (key !== undefined) live.get(this)?.delete(key);
  return remove.call(this, type, listener, options);
};
const timers = new Set();
const setT = globalThis.setTimeout, clearT = globalThis.clearTimeout;
globalThis.setTimeout = (fn, ms, ...rest) => { const id = setT(() => { timers.delete(id); typeof fn === "function" && fn(...rest); }, ms); timers.add(id); return id; };
globalThis.clearTimeout = (id) => { timers.delete(id); return clearT(id); };
const setI = globalThis.setInterval, clearI = globalThis.clearInterval;
globalThis.setInterval = (...args) => { const id = setI(...args); timers.add(id); return id; };
globalThis.clearInterval = (id) => { timers.delete(id); return clearI(id); };
globalThis.__probes = {
  listeners: () => { let n = 0; for (const set of live.values()) n += set.size; return n; },
  timers: () => timers.size,
};
`

const page = `
import "./probes.js";
import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { BrowserHost } from "@effect/ui/html";
import { Effect, Exit, Metric, Scope } from "effect";
import { SequenceViewer } from ${JSON.stringify(join(src, "SequenceViewer.tsx"))};
import { SequenceDiagram } from ${JSON.stringify(join(src, "render/SequenceDiagram.ts"))};
import { loginFlow, minimal } from ${JSON.stringify(join(src, "fixtures/index.ts"))};

const stage = document.getElementById("stage");
// React attaches its own event listeners to the root's container once, and keeps them: the baseline includes them.
let root = createRoot(stage);
const render = (docs) => flushSync(() => root.render(docs.map((d, i) => createElement(SequenceViewer, { key: i, document: d, className: "probe" }))));
const textMeasure = () => globalThis[Symbol.for("@codecaine-ai/text-measure/registry@1")]?.listeners.size ?? 0;

let started = 0, ended = 0;
const fiberMetrics = { recordFiberStart: () => void started++, recordFiberEnd: () => void ended++ };

globalThis.__t = {
  docs: { loginFlow, minimal },
  mount: (names) => { root ??= createRoot(stage); render(names.map((n) => globalThis.__t.docs[n])); },
  retitle: (title) => render([{ ...loginFlow, title }]),
  unmount: () => { flushSync(() => root.unmount()); root = undefined; },
  counts: () => ({
    nodes: document.querySelectorAll("*").length,
    listeners: globalThis.__probes.listeners(),
    timers: globalThis.__probes.timers(),
    textMeasure: textMeasure(),
  }),
  // The Effect UI tree on its own, with a fiber probe: every fiber it starts must end with its Scope.
  directCycle: async () => {
    const node = document.createElement("div");
    document.body.append(node);
    const scope = Scope.makeUnsafe("sequential");
    await Effect.runPromise(
      BrowserHost.mountEffect(SequenceDiagram, { document: minimal }, node, { head: false, key: "direct" }).pipe(
        Scope.provide(scope),
        Effect.provideService(Metric.FiberRuntimeMetrics, fiberMetrics)
      )
    );
    await new Promise((resolve) => setTimeout(resolve, 50));
    const drawn = node.querySelectorAll("svg text").length;
    const whileMounted = started - ended;
    await Effect.runPromise(Scope.close(scope, Exit.void));
    await new Promise((resolve) => setTimeout(resolve, 50));
    const after = { drawn, whileMounted, started, live: started - ended, nodes: node.childNodes.length };
    node.remove();
    return after;
  },
};
`

let browser: Browser
let server: Server
let tab: Page

beforeAll(async () => {
  rmSync(work, { recursive: true, force: true })
  mkdirSync(work, { recursive: true })
  // Its own package.json: the package's "sideEffects": false would drop the probes import.
  writeFileSync(join(work, "package.json"), JSON.stringify({ name: "sequence-browser-check", private: true, sideEffects: true }))
  writeFileSync(join(work, "probes.js"), probes)
  writeFileSync(join(work, "page.tsx"), page)
  const built = await Bun.build({ entrypoints: [join(work, "page.tsx")], outdir: join(work, "dist"), target: "browser" })
  if (!built.success) throw new AggregateError(built.logs, "the browser check page did not build")
  const script = readFileSync(join(work, "dist/page.js"), "utf8")
  const html = `<!doctype html><html><body><div id="stage"></div><script type="module" src="/page.js"></script></body></html>`
  // node:http, not Bun.serve: the happy-dom preload replaces the global Response.
  server = createServer((request, response) => {
    const js = request.url === "/page.js"
    response.writeHead(200, { "content-type": js ? "text/javascript" : "text/html" })
    response.end(js ? script : html)
  })
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
  const port = (server.address() as AddressInfo).port
  browser = await chromium.launch()
  tab = await browser.newPage()
  const errors: Array<string> = []
  tab.on("pageerror", (error) => errors.push(String(error)))
  await tab.goto(`http://127.0.0.1:${port}/`)
  await tab.waitForFunction(() => (globalThis as any).__t !== undefined)
  expect(errors).toEqual([])
}, 60_000)

afterAll(async () => {
  await browser?.close()
  await new Promise((resolve) => server?.close(resolve))
  rmSync(work, { recursive: true, force: true })
})

type Counts = { nodes: number; listeners: number; timers: number; textMeasure: number }
const counts = (): Promise<Counts> => tab.evaluate(() => (globalThis as any).__t.counts())
const settle = (): Promise<void> => tab.waitForTimeout(50)

test("SequenceViewer mounts, follows new props in place and unmounts with nothing left", async () => {
  const base = await counts()

  await tab.evaluate(() => (globalThis as any).__t.mount(["loginFlow", "minimal"]))
  await tab.waitForFunction(() => document.querySelectorAll("svg.sequence-diagram[role=img]").length === 2)
  // DrawSequence wrote each diagram's markup.
  await tab.locator("svg.sequence-diagram.probe text", { hasText: "Login page" }).first().waitFor()
  const markers = await tab.evaluate(() =>
    [...document.querySelectorAll("svg.sequence-diagram")].map((svg) => svg.querySelector("marker")?.id ?? "")
  )
  expect(markers.every((id) => id.length > 0)).toBe(true)
  expect(new Set(markers).size).toBe(2)
  const mounted = await counts()
  expect(mounted.textMeasure).toBe(base.textMeasure + 2)

  await tab.evaluate(() => (globalThis as any).__t.mount(["loginFlow"]))
  await tab.evaluate(() => ((document.querySelector("svg.sequence-diagram") as any).__mark = "same"))
  await tab.evaluate(() => (globalThis as any).__t.retitle("Sign in"))
  await tab.getByRole("img", { name: "Sign in" }).waitFor()
  expect(await tab.evaluate(() => (document.querySelector("svg.sequence-diagram") as any).__mark)).toBe("same")

  await tab.evaluate(() => (globalThis as any).__t.unmount())
  await settle()
  expect(await counts()).toEqual(base)

  for (let i = 0; i < 30; i++) {
    await tab.evaluate(() => (globalThis as any).__t.mount(["minimal", "loginFlow"]))
    await tab.locator("svg.sequence-diagram text").first().waitFor()
    await tab.evaluate(() => (globalThis as any).__t.unmount())
  }
  await settle()
  expect(await counts()).toEqual(base)
}, 60_000)

test("the Effect UI diagram's fibers end when its Scope closes", async () => {
  const result = await tab.evaluate(() => (globalThis as any).__t.directCycle())
  expect(result.drawn).toBeGreaterThan(0)
  expect(result.whileMounted).toBeGreaterThan(0)
  expect(result.live).toBe(0)
  expect(result.nodes).toBe(0)
}, 30_000)

// The Mount this check covers, named for the gate's import rule.
export type Covered = typeof DrawSequence
