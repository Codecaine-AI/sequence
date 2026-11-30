import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { minimal } from "../../../sequence/src/fixtures/minimal.ts";
import { runRender } from "../render.ts";

test("Climb writes a standalone SVG with both participants and both message arrows", async () => {
  const runDir = await mkdtemp(join(tmpdir(), "climb-render-"));
  try {
    const briefDir = join(runDir, "request-reply");
    await mkdir(briefDir);
    await writeFile(join(briefDir, "input.json"), JSON.stringify(minimal));
    await writeFile(join(runDir, "round.json"), JSON.stringify({
      version: 1,
      briefs: [{ slug: "request-reply", sidecar: "request-reply/input.json" }],
    }));

    expect(await runRender({ runDir })).toMatchObject([{ slug: "request-reply", rendered: true }]);

    const source = await readFile(join(briefDir, "diagram.svg"), "utf8");
    const svg = new DOMParser().parseFromString(source, "image/svg+xml").documentElement;
    expect(svg.getAttribute("xmlns")).toBe("http://www.w3.org/2000/svg");
    expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
    expect(svg.localName).toBe("svg");

    const width = Number(svg.getAttribute("width"));
    const height = Number(svg.getAttribute("height"));
    expect(svg.getAttribute("viewBox")).toBe(`0 0 ${width} ${height}`);
    expect(Array.from(svg.querySelectorAll("text"), (label) => label.textContent).sort()).toEqual([
      "client", "client", "request", "response", "service", "service",
    ]);

    const arrows = Array.from(svg.querySelectorAll("line[marker-end]"));
    expect(arrows).toHaveLength(2);
    const [request, response] = arrows;
    const left = Number(request.getAttribute("x1"));
    const right = Number(request.getAttribute("x2"));
    const requestY = Number(request.getAttribute("y1"));
    const responseY = Number(response.getAttribute("y1"));
    expect(Number(request.getAttribute("y2"))).toBe(requestY);
    expect(Number(response.getAttribute("x1"))).toBe(right);
    expect(Number(response.getAttribute("x2"))).toBe(left);
    expect(Number(response.getAttribute("y2"))).toBe(responseY);
    expect(left).toBeGreaterThan(0);
    expect(right).toBeGreaterThan(left);
    expect(width).toBeGreaterThan(right);
    expect(requestY).toBeGreaterThan(0);
    expect(responseY).toBeGreaterThan(requestY);
    expect(height).toBeGreaterThan(responseY);
  } finally {
    await rm(runDir, { recursive: true, force: true });
  }
});
