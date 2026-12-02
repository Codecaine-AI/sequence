// The browser check of the React mount entry (SequenceViewer). It bundles a
// page with Bun, serves it on a free local port and drives it in Chromium.
//
// It proves: the svg is where the host put it, with the computed size the
// React viewer had under the host's CSS; the drawing follows new props in
// place; two mounts keep their own marker ids; unmount leaves no DOM nodes,
// event listeners, timers or text-measure listeners behind, over many cycles;
// and the Effect UI tree's fibers all end when its Scope closes.
import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium, type Browser, type Page } from "playwright"


const here = dirname(fileURLToPath(import.meta.url))
const src = here
// Under node_modules, so the page's bare imports resolve from the workspace.
const work = join(here, "../node_modules/.sequence-browser-check")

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
import { layoutSequence } from ${JSON.stringify(join(src, "layout.ts"))};
import { renderSequenceSvgContents } from ${JSON.stringify(join(src, "render/svg.ts"))};
import { sequenceStyleToCssVars } from ${JSON.stringify(join(src, "theme.ts"))};
import { loginFlow, minimal } from ${JSON.stringify(join(src, "fixtures/index.ts"))};

const stage = document.getElementById("stage");
// React attaches its own event listeners to the root's container once, and keeps them: the baseline includes them.
let root = createRoot(stage);
const render = (docs) => flushSync(() => root.render(docs.map((d, i) => createElement(SequenceViewer, { key: i, document: d, className: "probe" }))));
const textMeasure = () => globalThis[Symbol.for("@codecaine-ai/text-measure/registry@1")]?.listeners.size ?? 0;

let started = 0, ended = 0;
const fiberMetrics = { recordFiberStart: () => void started++, recordFiberEnd: () => void ended++ };

// The React viewer before the port (main ba4d161, render/SequenceDiagram.tsx), as the reference.
const ReactMainViewer = ({ document: doc }) => {
  const layout = layoutSequence(doc);
  return createElement("svg", {
    xmlns: "http://www.w3.org/2000/svg", className: "sequence-diagram", role: "img",
    "aria-label": doc.title ?? "Sequence diagram", width: layout.width, height: layout.height,
    viewBox: \`0 0 \${layout.width} \${layout.height}\`,
    style: { ...sequenceStyleToCssVars(doc.style), display: "block", maxWidth: "100%", height: "auto" },
    dangerouslySetInnerHTML: { __html: renderSequenceSvgContents(doc, layout, "reference") },
  });
};
// docs-workbench's preview, its markup and the rules that size the diagram.
const Preview = ({ viewer }) => createElement("section", { className: "docs-sequence-preview" },
  createElement("button", { type: "button", className: "docs-sequence-preview-button" },
    createElement(viewer, { document: loginFlow }), createElement("span", { className: "docs-sequence-expand" }, "View larger")));
const hostRoot = createRoot(document.getElementById("host"));

globalThis.__t = {
  hostPreviews: () => flushSync(() => hostRoot.render([
    createElement("div", { key: "a", className: "slot", "data-side": "react-main" }, createElement(Preview, { viewer: ReactMainViewer })),
    createElement("div", { key: "b", className: "slot", "data-side": "mount-entry" }, createElement(Preview, { viewer: SequenceViewer })),
  ])),
  hostStyles: () => [...document.querySelectorAll(".slot")].map((slot) => {
    const svg = slot.querySelector("svg.sequence-diagram");
    const style = getComputedStyle(svg);
    return {
      side: slot.dataset.side,
      matches: svg.matches(".docs-sequence-preview-button > svg.sequence-diagram"),
      width: style.width, height: style.height, maxHeight: style.maxHeight, display: style.display,
      box: [svg.getBoundingClientRect().width, svg.getBoundingClientRect().height].map(Math.round),
      texts: svg.querySelectorAll("text").length,
    };
  }),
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
  // docs-workbench's rules that size the preview (docs-system a84d4c3, SequenceEmbed/styles.css), with its tokens resolved.
  const hostCss = `.slot { width: 640px } .docs-sequence-preview { min-width: 0; overflow: hidden }
    .docs-sequence-preview-button { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; padding: 12px }
    .docs-sequence-preview-button > svg.sequence-diagram { width: 100%; height: auto; max-height: min(var(--docs-sequence-max-height, 420px), 55vh) }`
  const html = `<!doctype html><html><head><style>${hostCss}</style></head><body><div id="host"></div><div id="stage"></div><script type="module" src="/page.js"></script></body></html>`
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
  // Two viewers, each with two: the React svg's size and the Effect UI drawing follow the text metrics.
  expect(mounted.textMeasure).toBe(base.textMeasure + 4)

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

test("the svg stays a direct child of the host, with the React viewer's computed size", async () => {
  await tab.evaluate(() => (globalThis as any).__t.hostPreviews())
  await tab.waitForFunction(() => document.querySelectorAll(".slot svg text").length > 0 &&
    [...document.querySelectorAll(".slot")].every((slot) => slot.querySelector("svg text") !== null))
  const [reactMain, mountEntry] = await tab.evaluate(() => (globalThis as any).__t.hostStyles())
  console.log("host styles", JSON.stringify([reactMain, mountEntry]))
  expect(reactMain.matches).toBe(true)
  expect(mountEntry.matches).toBe(true)
  const { side: _a, ...expected } = reactMain
  const { side: _b, ...actual } = mountEntry
  expect(actual).toEqual(expected)
}, 30_000)

test("the Effect UI diagram's fibers end when its Scope closes", async () => {
  const result = await tab.evaluate(() => (globalThis as any).__t.directCycle())
  expect(result.drawn).toBeGreaterThan(0)
  expect(result.whileMounted).toBeGreaterThan(0)
  expect(result.live).toBe(0)
  expect(result.nodes).toBe(0)
}, 30_000)

