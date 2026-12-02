import type {
  SeqPoint,
  SeqRect,
  SeqTextAnchor,
  SequenceFragmentLayout,
  SequenceLayout,
  SequenceMessageLayout,
  SequenceNoteLayout,
  SequenceParticipantLayout,
} from "../layout";
import type { SequenceDocument, SequenceStyle } from "../schema";
import {
  SEQUENCE_TYPOGRAPHY,
  sequenceFont,
  singleLineText,
  withoutXmlInvalid,
  type SequenceTextRole,
} from "../text";
import {
  resolveSequenceColors,
  sequenceStyleToCssVars,
  type SequenceResolvedColors,
} from "../theme";

/**
 * Text or attribute value as XML: markup characters escaped, and code points
 * XML 1.0 forbids removed (a schema-valid document may contain them; drawn
 * labels already went through the same removal in `singleLineText`).
 */
function escapeXml(value: string): string {
  return withoutXmlInvalid(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function number(value: number): string {
  return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(3)));
}

/** ` opacity="…"` when the style sets one; empty otherwise (default 1). */
function opacityAttr(value: number | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? ` opacity="${number(value)}"`
    : "";
}

function pointsPath(points: SeqPoint[], close = false): string {
  const [first, ...rest] = points;
  if (first === undefined) return "";
  const commands = [`M ${number(first.x)} ${number(first.y)}`];
  for (const point of rest) commands.push(`L ${number(point.x)} ${number(point.y)}`);
  if (close) commands.push("Z");
  return commands.join(" ");
}

/** Escaped single-line label text: the collapsed string layout measured. */
function labelText(value: string): string {
  return escapeXml(singleLineText(value));
}

/** An opaque background box behind a label, so no line shows through its text. */
function labelBackground(box: SeqRect, colors: SequenceResolvedColors, className: string): string {
  if (box.width <= 0 || box.height <= 0) return "";
  return `<rect class="${className}" x="${number(box.x)}" y="${number(box.y)}" width="${number(box.width)}" height="${number(box.height)}" fill="${colors.background}" />`;
}

function textAnchor(anchor: SeqTextAnchor): string {
  return `x="${number(anchor.x)}" y="${number(anchor.y)}" text-anchor="${anchor.anchor}"`;
}

const FONT_FAMILY_ATTR = escapeXml(`var(--seq-font-family, ${SEQUENCE_TYPOGRAPHY.family})`);

/**
 * Font attributes for one text role: the exact font layout measured.
 * `geometricPrecision` keeps the measured widths at any display scale:
 * otherwise Chromium re-shapes SVG text at a rounded on-screen size whenever
 * the diagram is scaled (fit-to-column, thumbnails, even a viewBox a
 * fraction of a pixel off its box), and painted widths drift from the
 * measured ones by up to about half a pixel.
 */
function fontAttrs(role: SequenceTextRole, scale: number): string {
  const font = sequenceFont(role, scale);
  return `font-family="${FONT_FAMILY_ATTR}" font-size="${number(font.size)}" font-weight="${font.weight}" text-rendering="geometricPrecision"`;
}

/**
 * One `<tspan x dy>` per line, each `dy` measured from the previous span's
 * baseline. Blank lines emit no span (an empty span cannot carry `dy`); the
 * next span's `dy` covers them.
 */
function lineSpans(lines: string[], x: number, lineHeight: number): string {
  let previous = 0;
  const spans: string[] = [];
  lines.forEach((line, index) => {
    if (line.trim() === "") return;
    spans.push(`<tspan x="${number(x)}" dy="${number((index - previous) * lineHeight)}">${escapeXml(line)}</tspan>`);
    previous = index;
  });
  return spans.join("");
}

function renderDefs(scale: number, colors: SequenceResolvedColors, markerPrefix: string): string {
  return [
    "<defs>",
    `<marker id="${markerPrefix}-sync" data-seq-marker="sync" viewBox="0 0 10 9" refX="9" refY="4.5" markerWidth="${number(10 * scale)}" markerHeight="${number(9 * scale)}" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M 0 0 L 9 4.5 L 0 9 Z" fill="${colors.messageStroke}" /></marker>`,
    `<marker id="${markerPrefix}-async" data-seq-marker="async" viewBox="0 0 10 9" refX="9" refY="4.5" markerWidth="${number(10 * scale)}" markerHeight="${number(9 * scale)}" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M 1 1 L 9 4.5 L 1 8" fill="none" stroke="${colors.messageStroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></marker>`,
    `<marker id="${markerPrefix}-return" data-seq-marker="return" viewBox="0 0 10 9" refX="9" refY="4.5" markerWidth="${number(10 * scale)}" markerHeight="${number(9 * scale)}" orient="auto-start-reverse" markerUnits="userSpaceOnUse"><path d="M 1 1 L 9 4.5 L 1 8" fill="none" stroke="${colors.lifelineStroke}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></marker>`,
    "</defs>",
  ].join("");
}

/** Square, like the fragment frames. */
const PARTICIPANT_CORNER_RADIUS = 0;

/** How much of the text color each nesting level mixes into an activation bar. */
const ACTIVATION_LEVEL_SHADE = 33;
const ACTIVATION_MAX_SHADE = 66;

/**
 * An activation bar's fill: level 0 takes the plain fill, and each nested
 * level mixes in more of the text color. Text contrasts with the page in
 * both themes, so a stacked bar always stands apart from the bar below it.
 */
function activationFill(level: number, colors: SequenceResolvedColors): string {
  const shade = Math.min(level * ACTIVATION_LEVEL_SHADE, ACTIVATION_MAX_SHADE);
  return shade > 0
    ? `color-mix(in srgb, ${colors.activationFill}, ${colors.text} ${shade}%)`
    : colors.activationFill;
}

function renderParticipant(
  participant: SequenceParticipantLayout,
  scale: number,
  colors: SequenceResolvedColors,
  style: SequenceStyle,
): string {
  const name = participant.label ?? participant.name;
  const stereotype = participant.stereotype && participant.stereotype.length > 0
    ? `«${participant.stereotype}»`
    : undefined;
  const groupOpacity = opacityAttr(style.participant?.opacity);

  if (participant.actor) {
    const center = participant.centerX;
    const headY = participant.header.y + 5 * scale;
    const bodyTop = participant.header.y + 10 * scale;
    const bodyBottom = participant.header.y + 20 * scale;
    const armY = participant.header.y + 15 * scale;
    const label = {
      ...participant.labelAnchor,
      y: participant.header.y + participant.header.height - 2 * scale,
    };
    const actorStereotype = participant.stereotypeAnchor
      ? { ...participant.stereotypeAnchor, y: participant.header.y + 29 * scale }
      : undefined;
    const glyph = [
      `<circle cx="${number(center)}" cy="${number(headY)}" r="${number(4 * scale)}" fill="${colors.background}" stroke="${colors.participantStroke}" stroke-width="${number(1.5 * scale)}" />`,
      `<path d="M ${number(center)} ${number(bodyTop)} V ${number(bodyBottom)} M ${number(center - 7 * scale)} ${number(armY)} H ${number(center + 7 * scale)} M ${number(center)} ${number(bodyBottom)} L ${number(center - 6 * scale)} ${number(bodyBottom + 7 * scale)} M ${number(center)} ${number(bodyBottom)} L ${number(center + 6 * scale)} ${number(bodyBottom + 7 * scale)}" fill="none" stroke="${colors.participantStroke}" stroke-width="${number(1.5 * scale)}" stroke-linecap="round" />`,
    ].join("");
    return [
      `<g class="seq-participant seq-participant--actor" data-participant-id="${escapeXml(participant.id)}"${groupOpacity}>`,
      glyph,
      stereotype && actorStereotype
        ? `<text ${textAnchor(actorStereotype)} class="seq-stereotype" fill="${colors.participantText}" ${fontAttrs("stereotype", scale)}>${labelText(stereotype)}</text>`
        : "",
      `<text ${textAnchor(label)} class="seq-participant-label" fill="${colors.participantText}" ${fontAttrs("participant", scale)}>${labelText(name)}</text>`,
      "</g>",
    ].join("");
  }

  const cornerRadius = typeof style.participant?.cornerRadius === "number"
    && Number.isFinite(style.participant.cornerRadius)
    && style.participant.cornerRadius >= 0
    ? style.participant.cornerRadius
    : PARTICIPANT_CORNER_RADIUS;
  return [
    `<g class="seq-participant seq-participant--box" data-participant-id="${escapeXml(participant.id)}"${groupOpacity}>`,
    `<rect x="${number(participant.header.x)}" y="${number(participant.header.y)}" width="${number(participant.header.width)}" height="${number(participant.header.height)}" rx="${number(cornerRadius * scale)}" fill="${colors.participantFill}" stroke="${colors.participantStroke}" stroke-width="${number(1.25 * scale)}" />`,
    stereotype && participant.stereotypeAnchor
      ? `<text ${textAnchor(participant.stereotypeAnchor)} class="seq-stereotype" fill="${colors.participantText}" ${fontAttrs("stereotype", scale)}>${labelText(stereotype)}</text>`
      : "",
    `<text ${textAnchor(participant.labelAnchor)} class="seq-participant-label" fill="${colors.participantText}" ${fontAttrs("participant", scale)}>${labelText(name)}</text>`,
    "</g>",
  ].join("");
}

function renderMessage(
  message: SequenceMessageLayout,
  scale: number,
  colors: SequenceResolvedColors,
  style: SequenceStyle,
  markerPrefix: string,
): string {
  const marker = `${markerPrefix}-${message.line}`;
  // A return takes the lifeline gray, so color tells a reply from a call.
  const stroke = message.line === "return" ? colors.lifelineStroke : colors.messageStroke;
  const dash = message.line === "return"
    ? ` stroke-dasharray="${number(6 * scale)} ${number(4 * scale)}"`
    : "";
  const geometry = message.selfLoop && message.selfLoop.length > 1
    ? `<path d="${pointsPath(message.selfLoop)}" fill="none" stroke="${stroke}" stroke-width="${number(1.5 * scale)}"${dash} marker-end="url(#${marker})" />`
    : `<line x1="${number(message.x1)}" y1="${number(message.y1)}" x2="${number(message.x2)}" y2="${number(message.y2)}" stroke="${stroke}" stroke-width="${number(1.5 * scale)}"${dash} marker-end="url(#${marker})" />`;
  return [
    `<g class="seq-message seq-message--${message.line}" data-item-id="${escapeXml(message.id)}"${opacityAttr(style.message?.opacity)}>`,
    geometry,
    labelBackground(message.labelBox, colors, "seq-label-box"),
    `<text ${textAnchor(message.label)} class="seq-message-label" fill="${colors.messageText}" ${fontAttrs("message", scale)}>${labelText(message.text)}</text>`,
    "</g>",
  ].join("");
}

function bracketed(value: string): string {
  return value.startsWith("[") && value.endsWith("]") ? value : `[${value}]`;
}

function renderFragment(
  fragment: SequenceFragmentLayout,
  scale: number,
  colors: SequenceResolvedColors,
  style: SequenceStyle,
): string {
  const frame = fragment.outer;
  const bodyOpacity = style.fragment?.bodyOpacity;
  const bodyFill = typeof bodyOpacity === "number"
    && Number.isFinite(bodyOpacity)
    && bodyOpacity > 0
    ? ` fill="${colors.fragmentStroke}" fill-opacity="${number(bodyOpacity)}"`
    : ' fill="none"';
  return [
    `<g class="seq-fragment seq-fragment--${fragment.op}" data-item-id="${escapeXml(fragment.id)}">`,
    `<rect x="${number(frame.x)}" y="${number(frame.y)}" width="${number(frame.width)}" height="${number(frame.height)}"${bodyFill} stroke="${colors.fragmentStroke}" stroke-width="${number(1.5 * scale)}" />`,
    `<path class="seq-fragment-tab" data-seq-fragment-tab="true" d="${pointsPath(fragment.tabPath, true)}" fill="${colors.fragmentLabelFill}" stroke="${colors.fragmentStroke}" stroke-width="${number(1.5 * scale)}" stroke-linejoin="miter" />`,

    ...fragment.dividerYs.map((y) =>
      `<line class="seq-operand-divider" data-seq-operand-divider="true" x1="${number(frame.x)}" y1="${number(y)}" x2="${number(frame.x + frame.width)}" y2="${number(y)}" stroke="${colors.fragmentStroke}" stroke-width="${number(scale)}" stroke-dasharray="${number(6 * scale)} ${number(4 * scale)}" />`
    ),

    "</g>",
  ].join("");
}

function renderFragmentLabels(fragment: SequenceFragmentLayout, scale: number, colors: SequenceResolvedColors): string {
  return [
    `<text class="seq-fragment-op" x="${number(fragment.tab.x + 6 * scale)}" y="${number(fragment.tab.y + 14 * scale)}" fill="${colors.fragmentLabelText}" stroke="${colors.fragmentLabelFill}" stroke-width="${number(4 * scale)}" paint-order="stroke" ${fontAttrs("fragmentOp", scale)}>${labelText(fragment.op)}</text>`,
    ...fragment.guardLabels.map((guard) => guard.label
      ? labelBackground(guard.box, colors, "seq-label-box")
        + `<text ${textAnchor(guard.anchor)} class="seq-fragment-guard" data-operand="${guard.operand}" fill="${colors.text}" ${fontAttrs("guard", scale)}>${labelText(bracketed(guard.label))}</text>`
      : ""),
  ].join("");
}

function renderNote(
  note: SequenceNoteLayout,
  scale: number,
  colors: SequenceResolvedColors,
  style: SequenceStyle,
): string {
  const box = note.box;
  const fold = Math.min(12 * scale, box.width / 4, box.height / 3);
  const outline = [
    `M ${number(box.x)} ${number(box.y)}`,
    `H ${number(box.x + box.width - fold)}`,
    `L ${number(box.x + box.width)} ${number(box.y + fold)}`,
    `V ${number(box.y + box.height)}`,
    `H ${number(box.x)}`,
    "Z",
  ].join(" ");
  const foldPath = note.foldPath.length > 1
    ? pointsPath(note.foldPath)
    : `M ${number(box.x + box.width - fold)} ${number(box.y)} V ${number(box.y + fold)} H ${number(box.x + box.width)}`;
  return [
    `<g class="seq-note seq-note--${note.side}" data-item-id="${escapeXml(note.id)}"${opacityAttr(style.note?.opacity)}>`,
    `<path d="${outline}" fill="${colors.noteFill}" stroke="${colors.noteStroke}" stroke-width="${number(1.25 * scale)}" stroke-linejoin="round" />`,
    `<path class="seq-note-fold" data-seq-note-fold="true" d="${foldPath}" fill="none" stroke="${colors.noteStroke}" stroke-width="${number(1.25 * scale)}" stroke-linejoin="round" />`,
    `<text ${textAnchor(note.label)} class="seq-note-text" fill="${colors.noteText}" ${fontAttrs("note", scale)}>${lineSpans(note.lines, note.label.x, note.lineHeight)}</text>`,
    "</g>",
  ].join("");
}

export function renderSequenceSvgContents(
  document: SequenceDocument,
  layout: SequenceLayout,
  viewerId?: string,
): string {
  // React root prefixes can contain punctuation. Encode the instance ID as
  // ASCII so the same fragment is safe in both an SVG id and a CSS url().
  const markerPrefix = viewerId === undefined ? "seq-arrow"
    : `seq-arrow-${Array.from(viewerId, (char) => char.codePointAt(0)!.toString(16)).join("-")}`;
  const style = document.style;
  const colors = resolveSequenceColors(style);
  // A set dash draws equal dashes and gaps; the default packs 6px dashes
  // with 3px gaps, so a lifeline reads as one line running out of its box.
  const lifelineDash: [number, number] = typeof style.lifeline?.dash === "number"
    && Number.isFinite(style.lifeline.dash)
    && style.lifeline.dash >= 0
    ? [style.lifeline.dash, style.lifeline.dash]
    : [6, 3];
  const lifelineDashAttr = lifelineDash[0] > 0
    ? ` stroke-dasharray="${number(lifelineDash[0] * layout.scale)} ${number(lifelineDash[1] * layout.scale)}"`
    : "";
  const lifelineOpacity = opacityAttr(style.lifeline?.opacity);
  const activationOpacity = opacityAttr(style.activation?.opacity);
  return [
    renderDefs(layout.scale, colors, markerPrefix),
    `<rect class="seq-background" x="0" y="0" width="${number(layout.width)}" height="${number(layout.height)}" fill="${colors.background}" />`,
    layout.title
      ? `<text ${textAnchor(layout.title.anchor)} class="seq-title" fill="${colors.text}" ${fontAttrs("title", layout.scale)}>${lineSpans(layout.title.lines, layout.title.anchor.x, layout.title.lineHeight)}</text>`
      : "",
    `<g class="seq-lifelines">${layout.lifelines.map((lifeline) =>
      `<line data-participant-id="${escapeXml(lifeline.participantId)}" x1="${number(lifeline.x)}" y1="${number(lifeline.y1)}" x2="${number(lifeline.x)}" y2="${number(lifeline.y2)}" stroke="${colors.lifelineStroke}" stroke-width="${number(layout.scale)}"${lifelineDashAttr}${lifelineOpacity} />`
    ).join("")}</g>`,
    `<g class="seq-fragments">${layout.fragments.map((fragment) => renderFragment(fragment, layout.scale, colors, style)).join("")}</g>`,
    `<g class="seq-activations">${layout.activations.map((activation) =>
      `<rect data-participant-id="${escapeXml(activation.participantId)}" data-level="${activation.level}" x="${number(activation.rect.x)}" y="${number(activation.rect.y)}" width="${number(activation.rect.width)}" height="${number(activation.rect.height)}" fill="${activationFill(activation.level, colors)}" stroke="${activation.level > 0 ? style.activation?.stroke ?? colors.lifelineStroke : colors.activationStroke}" stroke-width="${number(activation.level > 0 ? 0.5 * layout.scale : layout.scale)}"${activationOpacity} />`
    ).join("")}</g>`,
    `<g class="seq-fragment-labels">${layout.fragments.map((fragment) => renderFragmentLabels(fragment, layout.scale, colors)).join("")}</g>`,
    `<g class="seq-messages">${layout.messages.map((message) => renderMessage(message, layout.scale, colors, style, markerPrefix)).join("")}</g>`,
    `<g class="seq-notes">${layout.notes.map((note) => renderNote(note, layout.scale, colors, style)).join("")}</g>`,
    `<g class="seq-participants">${layout.participants.map((participant) => renderParticipant(participant, layout.scale, colors, style)).join("")}</g>`,
    `<g class="seq-participant-footers">${layout.participantFooters.map((participant) => renderParticipant(participant, layout.scale, colors, style)).join("")}</g>`,
  ].join("");
}

function sequenceSvgStyleAttribute(document: SequenceDocument): string {
  return Object.entries(sequenceStyleToCssVars(document.style))
    .map(([name, value]) => `${name}: ${value}`)
    .join("; ");
}

/** The root `<svg>` attributes of a diagram: its size, view box, accessible name and style variables. */
export interface SequenceSvgFrame {
  readonly width: string;
  readonly height: string;
  readonly viewBox: string;
  readonly label: string;
  readonly variables: Readonly<Record<string, string>>;
}

export function sequenceSvgFrame(document: SequenceDocument, layout: SequenceLayout): SequenceSvgFrame {
  return {
    // The on-page viewer writes the layout's numbers as they are; the standalone string rounds them.
    width: String(layout.width),
    height: String(layout.height),
    viewBox: `0 0 ${layout.width} ${layout.height}`,
    label: document.title ?? "Sequence diagram",
    variables: sequenceStyleToCssVars(document.style),
  };
}

function wrapSequenceSvg(
  document: SequenceDocument,
  layout: SequenceLayout,
  contents: string,
): string {
  const style = sequenceSvgStyleAttribute(document);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" class="sequence-diagram" role="img" aria-label="${escapeXml(document.title ?? "Sequence diagram")}" width="${number(layout.width)}" height="${number(layout.height)}" viewBox="0 0 ${number(layout.width)} ${number(layout.height)}"${style ? ` style="${escapeXml(style)}"` : ""}>`,
    contents,
    "</svg>",
  ].join("");
}

export function renderStandaloneSequenceSvg(
  document: SequenceDocument,
  layout: SequenceLayout,
): string {
  return wrapSequenceSvg(document, layout, renderSequenceSvgContents(document, layout));
}
