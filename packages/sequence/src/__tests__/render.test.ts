import { afterEach, describe, expect, test } from "bun:test";
import { flat } from "@codecaine-ai/design-system";

import {
  SEQUENCE_LAYOUT,
  SEQUENCE_THEME_DEFAULTS,
  SEQUENCE_THEME_DEFAULTS_DARK,
  layoutSequence,
  renderSequenceSvgString,
  sequenceThemeCssVars,
  type SeqFont,
  type SequenceDocument,
  type SequenceTextMetrics,
} from "../index";
import { combinedFragments, loginFlow, minimal } from "../fixtures";
import { resolveSequenceColors } from "../theme";
import { eventually, mountDiagram, textMeasureListeners, type MountedDiagram } from "./mount-diagram";

const mounted: MountedDiagram[] = [];
afterEach(async () => {
  for (const diagram of mounted.splice(0)) await diagram.unmount();
});

async function mount(...args: Parameters<typeof mountDiagram>): Promise<MountedDiagram> {
  const diagram = await mountDiagram(...args);
  mounted.push(diagram);
  return diagram;
}

function svgElement(markup: string): SVGSVGElement {
  const host = document.createElement("div");
  host.innerHTML = markup;
  return host.querySelector("svg")!;
}

/** The strings one `<text>` paints: one per tspan, else its whole content. */
function drawnLines(text: Element): string[] {
  const spans = [...text.querySelectorAll("tspan")];
  return spans.length > 0 ? spans.map((span) => span.textContent ?? "") : [text.textContent ?? ""];
}

function spanOffsets(text: Element): number[] {
  return [...text.querySelectorAll("tspan")].map((span) => Number(span.getAttribute("dy")));
}

/** Deterministic measurer: half an em per UTF-16 code unit. */
const halfEm = (text: string, font: SeqFont): number => text.length * font.size * 0.5;

function drawnFont(text: Element): SeqFont {
  return {
    size: Number(text.getAttribute("font-size")),
    family: text.getAttribute("font-family") ?? "",
    weight: Number(text.getAttribute("font-weight")),
  };
}

function withNote(text: string, extra: Partial<SequenceDocument> = {}): SequenceDocument {
  return {
    ...minimal,
    ...extra,
    items: [...minimal.items, { kind: "note", id: "note-1", anchor: "p2", side: "right", text }],
  };
}

describe("sequence text measurement", () => {
  test("measures every painted text in the font the SVG draws it with", () => {
    const calls: Array<{ text: string; font: SeqFont }> = [];
    const measure = (text: string, font: SeqFont): number => {
      calls.push({ text, font });
      return halfEm(text, font);
    };
    const doc: SequenceDocument = {
      version: 1,
      id: "font-parity",
      title: "Font parity",
      participants: [
        { id: "p1", name: "user", kind: "actor" },
        { id: "p2", name: "api", kind: "participant", label: "Gateway", stereotype: "service" },
      ],
      items: [
        { kind: "message", id: "m1", from: "p1", to: "p2", line: "sync", text: "call gateway" },
        {
          kind: "fragment",
          id: "f1",
          op: "alt",
          operands: [
            {
              guard: "cached",
              items: [
                { kind: "message", id: "m2", from: "p2", to: "p2", line: "async", text: "self check" },
              ],
            },
            { items: [{ kind: "note", id: "n1", anchor: "p2", side: "right", text: "cold path" }] },
          ],
        },
        { kind: "message", id: "m3", from: "p2", to: "p1", line: "return", text: "reply" },
      ],
      style: { scale: 1.5 },
    };
    // The viewer draws the same markup; a measurer is a function, so it is not a viewer prop.
    const texts = [...svgElement(renderSequenceSvgString(doc, measure)).querySelectorAll("text")];

    expect(texts.length).toBeGreaterThanOrEqual(10);
    for (const text of texts) {
      const drawn = drawnFont(text);
      // Hosts can only guarantee widths for the bundled family.
      expect(drawn.family).toMatch(/^var\(--seq-font-family, "?Inter"?,/);
      for (const line of drawnLines(text)) {
        const measured = calls.filter((call) => call.text === line);
        expect(measured.length).toBeGreaterThan(0);
        for (const { font } of measured) {
          expect(font.size).toBeCloseTo(drawn.size, 6);
          expect(font.weight).toBe(drawn.weight);
          expect(`var(--seq-font-family, ${font.family})`).toBe(drawn.family);
        }
      }
    }
  });

  test("wraps a long note inside its box", () => {
    const text = "every write lands in the patch ledger, so POST /api/undo can replay the inverse";
    const doc = withNote(text);
    const note = layoutSequence(doc, halfEm).notes[0]!;
    const drawn = svgElement(renderSequenceSvgString(doc, halfEm)).querySelector(".seq-note text")!;
    const lines = drawnLines(drawn);
    const inset = note.label.x - note.box.x;
    const lastBaseline = Number(drawn.getAttribute("y"))
      + spanOffsets(drawn).reduce((sum, dy) => sum + dy, 0);

    expect(lines.join(" ")).toBe(text);
    for (const line of lines) {
      expect(note.label.x + halfEm(line, drawnFont(drawn)))
        .toBeLessThanOrEqual(note.box.x + note.box.width - inset);
    }
    expect(lastBaseline + drawnFont(drawn).size * 0.25)
      .toBeLessThanOrEqual(note.box.y + note.box.height);
  });

  test("a note's text block sits centered in its box, one line or several", () => {
    for (const text of ["cold path", "first\nsecond\nthird"]) {
      const doc = withNote(text);
      const note = layoutSequence(doc).notes[0]!;
      const drawn = svgElement(renderSequenceSvgString(doc)).querySelector(".seq-note text")!;
      const size = drawnFont(drawn).size;
      // Glyphs reach 0.97 em above the first baseline and 0.25 em below the last.
      const top = Number(drawn.getAttribute("y")) - size * 0.97;
      const bottom = Number(drawn.getAttribute("y")) + (note.lines.length - 1) * note.lineHeight + size * 0.25;
      expect((top + bottom) / 2).toBeCloseTo(note.box.y + note.box.height / 2, 1);
    }
  });

  test("renders explicit note line breaks as separate tspans", () => {
    const doc = withNote("first\nsecond\n\nfourth");
    const note = layoutSequence(doc).notes[0]!;
    const drawn = svgElement(renderSequenceSvgString(doc)).querySelector(".seq-note text")!;
    const spans = [...drawn.querySelectorAll("tspan")];

    expect(drawnLines(drawn)).toEqual(["first", "second", "fourth"]);
    expect(spans.every((span) => span.getAttribute("x") === drawn.getAttribute("x"))).toBe(true);
    // The blank third line emits no span; the next span skips its height.
    expect(spanOffsets(drawn)).toEqual([0, note.lineHeight, 2 * note.lineHeight]);
  });

  test("wraps a title wider than the diagram instead of widening it", () => {
    const title = "A deliberately long diagram title that is much wider than this small two participant diagram ever gets";
    const plain = layoutSequence(minimal, halfEm);
    const titled = layoutSequence({ ...minimal, title }, halfEm);
    const drawn = svgElement(renderSequenceSvgString({ ...minimal, title }, halfEm))
      .querySelector(".seq-title")!;
    const lines = drawnLines(drawn);
    const left = Number(drawn.getAttribute("x"));
    const lastBaseline = Number(drawn.getAttribute("y"))
      + spanOffsets(drawn).reduce((sum, dy) => sum + dy, 0);

    expect(halfEm(title, drawnFont(drawn))).toBeGreaterThan(plain.width);
    expect(titled.width).toBe(plain.width);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ")).toBe(title);
    for (const line of lines) {
      expect(left + halfEm(line, drawnFont(drawn))).toBeLessThanOrEqual(titled.width - left);
    }
    expect(titled.participants[0]!.header.y)
      .toBeGreaterThan(lastBaseline + drawnFont(drawn).size * 0.25);
  });

  test("an injected wrap decides note and title lines at their content widths", () => {
    const requests: Array<{ text: string; maxWidth: number }> = [];
    const metrics: SequenceTextMetrics = {
      measure: halfEm,
      wrap: (text, _font, maxWidth) => {
        requests.push({ text, maxWidth });
        return text.split(" ");
      },
    };
    const doc = withNote("alpha beta gamma", { title: "Two words" });
    const svg = svgElement(renderSequenceSvgString(doc, metrics));
    const layout = layoutSequence(doc, metrics);
    const note = layout.notes[0]!;
    const noteRequest = requests.find(({ text }) => text === "alpha beta gamma")!;
    const titleRequest = requests.find(({ text }) => text === "Two words")!;

    expect(drawnLines(svg.querySelector(".seq-note text")!)).toEqual(["alpha", "beta", "gamma"]);
    expect(drawnLines(svg.querySelector(".seq-title")!)).toEqual(["Two", "words"]);
    // Notes wrap at NOTE_W; the box then hugs the lines, so it is narrower.
    expect(noteRequest.maxWidth).toBe(SEQUENCE_LAYOUT.NOTE_W - 2 * (note.label.x - note.box.x));
    expect(note.box.width).toBeLessThanOrEqual(SEQUENCE_LAYOUT.NOTE_W + 10);
    expect(titleRequest.maxWidth).toBe(layout.width - 2 * layout.title!.anchor.x);
  });
});

describe("sequence SVG rendering", () => {
  test("renders fixture labels in standalone SVG markup", () => {
    expect(renderSequenceSvgString(loginFlow)).toContain("input(username, password)");
    expect(renderSequenceSvgString(combinedFragments)).toContain("dispatch");
    expect(renderSequenceSvgString(minimal)).toContain("request");
  });

  test("each mounted diagram resolves its arrowhead to its own message color", async () => {
    const colors = ["#c02020", "#2050c0"];
    const diagrams = await Promise.all(colors.map((stroke) =>
      mount({ document: { ...minimal, style: { message: { stroke } } } }, stroke)
    ));
    await eventually(() => {
      for (const { node } of diagrams) expect(node.querySelector("line[marker-end]")).not.toBeNull();
    });

    const paints = diagrams.map(({ node }) => {
      const arrow = node.querySelector("line[marker-end]")!;
      const id = /^url\(#(.+)\)$/.exec(arrow.getAttribute("marker-end")!)![1]!;
      const marker = arrow.ownerDocument.getElementById(id);
      return [arrow.getAttribute("stroke"), marker?.querySelector("path")?.getAttribute("fill")];
    });
    expect(paints).toEqual(colors.map((stroke) => [stroke, stroke]));
  });

  test("defines the three UML arrowhead styles", () => {
    const svg = renderSequenceSvgString(loginFlow);
    expect(svg.match(/<marker\b/g)).toHaveLength(3);
    expect(svg).toContain('data-seq-marker="sync"');
    expect(svg).toContain('data-seq-marker="async"');
    expect(svg).toContain('data-seq-marker="return"');
  });

  test("draws fragment tabs and dashed operand dividers", () => {
    const svg = renderSequenceSvgString(combinedFragments);
    expect(svg).toContain('data-seq-fragment-tab="true"');
    expect(svg).toContain('data-seq-operand-divider="true"');
    expect(svg).toMatch(/data-seq-operand-divider="true"[^>]+stroke-dasharray=/);
  });

  test("document style is installed as inline CSS variables", () => {
    const svg = renderSequenceSvgString({
      ...minimal,
      style: { accent: "#112233", fragmentAccent: "#445566" },
    });
    expect(svg).toContain("--seq-accent: #112233");
    expect(svg).toContain("--seq-fragment-accent: #445566");

    // Per-element group colors are installed as variables too.
    const grouped = renderSequenceSvgString({
      ...minimal,
      style: {
        surface: { background: "#FAFAF0" },
        lifeline: { stroke: "#0000EE" },
        note: { fill: "#0FF0FF" },
      },
    });
    expect(grouped).toContain("--seq-bg: #FAFAF0");
    expect(grouped).toContain("--seq-lifeline: #0000EE");
    expect(grouped).toContain("--seq-note-fill: #0FF0FF");
  });

  test("the global scale multiplies typography, strokes, and markers", () => {
    const svg = renderSequenceSvgString({ ...minimal, style: { scale: 2 } });
    expect(svg).toContain('font-size="24"');
    expect(svg).toContain('stroke-width="3"');
    expect(svg).toContain('markerWidth="20"');
  });

  test("per-element colors override shortcuts in the SVG output", () => {
    const svg = renderSequenceSvgString({
      ...loginFlow,
      style: {
        accent: "#111111",
        participantFill: "#222222",
        fragmentAccent: "#333333",
        message: { stroke: "#AA0000" },
        participant: { fill: "#00BB00", stroke: "#00CC00", text: "#00DD00" },
        lifeline: { stroke: "#0000EE" },
        fragment: { stroke: "#FF00FF" },
        note: { fill: "#0FF0FF" },
      },
    });
    // Messages and their arrowheads use the per-element stroke, not accent.
    expect(svg).toContain('stroke="#AA0000"');
    expect(svg).toMatch(/data-seq-marker="sync"[^>]*>[^<]*<path[^>]+fill="#AA0000"/);
    expect(svg).toContain('fill="#00BB00"');
    expect(svg).toContain('stroke="#00CC00"');
    expect(svg).toContain('fill="#00DD00"');
    expect(svg).toMatch(/<g class="seq-lifelines">[^]*stroke="#0000EE"/);
    expect(svg).toContain('stroke="#FF00FF"');
    expect(svg).toContain('fill="#0FF0FF"');
    // The unresolved shortcut still applies where no per-element value exists
    // (activation bars keep following the muted default chain, not accent).
    expect(svg).toContain("var(--seq-activation-fill, var(--seq-muted, ");
    expect(svg).toContain("var(--seq-activation-stroke, var(--seq-muted, ");

    // With no per-element override, the shortcuts color lifelines and participant boxes.
    const shortcutsOnly = renderSequenceSvgString({
      ...minimal,
      style: { accent: "#123123", participantFill: "#456456" },
    });
    expect(shortcutsOnly).toMatch(/<g class="seq-lifelines">[^]*stroke="#123123"/);
    expect(shortcutsOnly).toMatch(/class="seq-participant seq-participant--box"[^]*fill="#456456"/);
  });

  test("defaults come from design-system tokens, below the --seq-* variables", () => {
    // Exports (<img>, PDF, resvg) and color inputs read the resolved defaults
    // directly, so each must stay a plain hex color in both themes.
    for (const defaults of [SEQUENCE_THEME_DEFAULTS, SEQUENCE_THEME_DEFAULTS_DARK]) {
      for (const value of Object.values(defaults)) expect(value).toMatch(/^#[0-9a-f]{6}$/i);
    }
    // Host CSS wins through --seq-*; a page with the design-system tokens
    // follows its theme; anything else paints the light token value.
    const background = renderSequenceSvgString(minimal).match(/class="seq-background"[^>]*fill="([^"]+)"/)?.[1];
    expect(background).toBe(`var(--seq-bg, var(--ds-color-surface-page, ${flat.light["color.surface.page"]}))`);
  });

  test("sequenceThemeCssVars pins one theme's defaults for a standalone SVG", () => {
    expect(sequenceThemeCssVars("dark")).toEqual({
      "--seq-accent": flat.dark["color.orange.solid"],
      "--seq-fragment-accent": flat.dark["color.blue.solid"],
      "--seq-participant-fill": flat.dark["color.surface.page"],
      "--seq-text": flat.dark["color.text.body"],
      "--seq-activation-fill": flat.dark["color.code.gutter-fg"],
      "--seq-activation-stroke": flat.dark["color.code.gutter-fg"],
      "--seq-note-stroke": flat.dark["color.gray.solid"],
      "--seq-lifeline": flat.dark["color.text.muted"],
      "--seq-participant-stroke": flat.dark["color.teal.solid"],
      // color-mix token, worked out to the hex a standalone SVG can paint.
      "--seq-note-fill": "#2e2b23",
      "--seq-bg": flat.dark["color.surface.page"],
    });
  });

  test("lifelines and notes default to their own colors, not the accent", () => {
    const colors = resolveSequenceColors({});
    expect(colors.lifelineStroke).toBe(`var(--seq-lifeline, var(--ds-color-text-muted, ${SEQUENCE_THEME_DEFAULTS.lifeline}))`);
    expect(colors.noteFill).toBe(`var(--seq-note-fill, var(--ds-color-yellow-soft, ${SEQUENCE_THEME_DEFAULTS.noteFill}))`);
    expect(colors.noteStroke).toBe(`var(--seq-note-stroke, var(--ds-color-gray-solid, ${SEQUENCE_THEME_DEFAULTS.noteStroke}))`);
  });

  test("each nested activation bar paints a different fill and outline from the bar it stacks on", () => {
    const nested = (style: SequenceDocument["style"]) => svgElement(renderSequenceSvgString({
      ...minimal,
      style,
      items: [
        { kind: "message", id: "call", from: "p1", to: "p2", line: "sync", text: "call" },
        { kind: "message", id: "check", from: "p2", to: "p2", line: "sync", text: "check" },
        { kind: "message", id: "deeper", from: "p2", to: "p2", line: "sync", text: "deeper" },
        { kind: "message", id: "deeper-back", from: "p2", to: "p2", line: "return", text: "" },
        { kind: "message", id: "check-back", from: "p2", to: "p2", line: "return", text: "" },
        { kind: "message", id: "back", from: "p2", to: "p1", line: "return", text: "done" },
      ],
    }));
    const svg = nested({});
    const bar = (level: number) =>
      svg.querySelector(`.seq-activations [data-participant-id="p2"][data-level="${level}"]`)!;
    const fills = [0, 1, 2].map((level) => bar(level).getAttribute("fill"));
    expect(new Set(fills).size).toBe(3);
    expect(bar(1).getAttribute("stroke")).not.toBe(bar(0).getAttribute("stroke"));
    // A document's own activation stroke outlines nested bars too.
    const styled = nested({ activation: { stroke: "#123456" } });
    expect(styled.querySelector('.seq-activations [data-level="1"]')!.getAttribute("stroke")).toBe("#123456");
  });

  test("participant boxes default to teal while messages keep the accent", () => {
    const colors = resolveSequenceColors({});
    expect(colors.participantStroke).toBe(`var(--seq-participant-stroke, var(--ds-color-teal-solid, ${SEQUENCE_THEME_DEFAULTS.participantStroke}))`);
    expect(colors.messageStroke).toContain("--seq-accent");
  });

  test("a return and its arrowhead take the lifeline color, and a document's lifeline stroke recolors them", () => {
    const strokes = (doc: SequenceDocument) => {
      const svg = svgElement(renderSequenceSvgString(doc));
      const line = (kind: string) => svg.querySelector(`.seq-message--${kind} line`)!.getAttribute("stroke");
      const head = svg.querySelector('[data-seq-marker="return"] path')!.getAttribute("stroke");
      return { call: line("sync"), reply: line("return"), head };
    };
    const { lifelineStroke, messageStroke } = resolveSequenceColors({});
    expect(strokes(minimal)).toEqual({ call: messageStroke, reply: lifelineStroke, head: lifelineStroke });
    expect(strokes({ ...minimal, style: { lifeline: { stroke: "#222222" }, message: { stroke: "#ff0000" } } }))
      .toEqual({ call: "#ff0000", reply: "#222222", head: "#222222" });
  });

  test("opacity, lifeline dash, corner radius, and body tint reach the SVG", () => {
    const svg = renderSequenceSvgString({
      ...combinedFragments,
      style: {
        participant: { opacity: 0.8, cornerRadius: 9 },
        lifeline: { dash: 12, opacity: 0.5 },
        message: { opacity: 0.7 },
        activation: { opacity: 0.6 },
        fragment: { bodyOpacity: 0.15 },
        note: { opacity: 0.9 },
      },
    });
    expect(svg).toMatch(/class="seq-participant seq-participant--box"[^>]*opacity="0.8"/);
    expect(svg).toContain('rx="9"');
    expect(svg).toMatch(/<g class="seq-lifelines">[^]*stroke-dasharray="12 12"[^>]*opacity="0.5"/);
    expect(svg).toMatch(/class="seq-message seq-message--[a-z]+"[^>]*opacity="0.7"/);
    expect(svg).toMatch(/<g class="seq-activations">[^]*opacity="0.6"/);
    expect(svg).toMatch(/fill-opacity="0.15"/);

    const withNote = renderSequenceSvgString({
      ...minimal,
      items: [
        ...minimal.items,
        { kind: "note", id: "note-1", anchor: "p2", side: "right", text: "hint" },
      ],
      style: { note: { opacity: 0.9 } },
    });
    expect(withNote).toMatch(/class="seq-note seq-note--[a-z]+"[^>]*opacity="0.9"/);
  });

  test("a lifeline dash of zero renders solid lifelines", () => {
    const svg = renderSequenceSvgString({
      ...minimal,
      style: { lifeline: { dash: 0 } },
    });
    const lifelines = svg.match(/<g class="seq-lifelines">.*?<\/g>/)![0];
    expect(lifelines).not.toContain("stroke-dasharray");
  });

  test("SequenceDiagram mounts as an accessible SVG", async () => {
    const { node } = await mount({ document: loginFlow, className: "fixture-viewer" });
    await eventually(() => expect(node.textContent).toContain("Login page"));
    const diagram = node.querySelector('[role="img"]')!;
    expect(diagram.getAttribute("aria-label")).toBe(loginFlow.title ?? "Sequence diagram");
    expect(diagram.tagName.toLowerCase()).toBe("svg");
    expect(diagram.classList.contains("fixture-viewer")).toBe(true);
  });

  test("SequenceDiagram unmount ends its fibers and leaves no node or text-measure listener", async () => {
    const before = textMeasureListeners();
    const diagram = await mountDiagram({ document: minimal }, "cycle");
    await eventually(() => expect(diagram.node.querySelectorAll("svg text").length).toBeGreaterThan(0));
    expect(diagram.liveFibers()).toBeGreaterThan(0);
    expect(textMeasureListeners()).toBe(before + 1);
    const { node } = diagram;
    await diagram.unmount();
    await eventually(() => expect(diagram.liveFibers()).toBe(0));
    expect(node.childNodes.length).toBe(0);
    expect(textMeasureListeners()).toBe(before);
  });
});


test("renders matching top and bottom participants, including actors", async () => {
  const { node: container } = await mount({ document: loginFlow });
  await eventually(() => expect(container.querySelector(".seq-participants")).not.toBeNull());
  const top = container.querySelectorAll(".seq-participants > .seq-participant");
  const bottom = container.querySelectorAll(".seq-participant-footers > .seq-participant");
  expect(bottom.length).toBe(top.length);
  for (let index = 0; index < top.length; index += 1) {
    expect(bottom[index]!.getAttribute("data-participant-id")).toBe(top[index]!.getAttribute("data-participant-id"));
    expect(bottom[index]!.textContent).toBe(top[index]!.textContent);
    expect(bottom[index]!.classList.contains("seq-participant--actor")).toBe(top[index]!.classList.contains("seq-participant--actor"));
  }
});

test("paints an opaque background box behind every message label and guard, above lines and bars", () => {
  const svg = renderSequenceSvgString(combinedFragments);
  expect(svg.indexOf('class="seq-fragment-labels"')).toBeGreaterThan(svg.indexOf('class="seq-activations"'));
  expect(svg.indexOf('class="seq-messages"')).toBeGreaterThan(svg.indexOf('class="seq-activations"'));
  const background = /class="seq-background"[^>]*fill="([^"]+)"/.exec(svg)![1];
  const labels = svg.match(/<text[^>]*class="seq-(?:message-label|fragment-guard)"/g) ?? [];
  const boxed = svg.match(new RegExp(`<rect class="seq-label-box"[^>]*fill="${background!.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}" /><text[^>]*class="seq-(?:message-label|fragment-guard)"`, "g")) ?? [];
  expect(labels.length).toBeGreaterThan(0);
  expect(boxed.length).toBe(labels.length);
});
