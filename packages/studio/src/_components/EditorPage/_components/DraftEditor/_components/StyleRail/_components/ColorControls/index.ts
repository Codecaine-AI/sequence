import { SEQUENCE_THEME_DEFAULTS, type SequenceStyle } from "@codecaine-ai/sequence"
import type { Html } from "@effect/ui/html"

import type { PatchSequenceStyle, RailSections } from "../../types"
import { defined, ratio } from "../../utils"
import { RailSection } from "../RailSection"
import { SliderRow } from "../SliderRow"
import { ColorRow } from "./_components/ColorRow"

const DEFAULTS = SEQUENCE_THEME_DEFAULTS

export type ColorControlsProps<M> = {
  style: SequenceStyle
  onPatch: PatchSequenceStyle<M>
  sections: RailSections<M>
}

/** An opacity slider: 0 to 1 in steps of 0.05. */
const Opacity = <M>(h: Html.H<M>, label: string, value: number | undefined, effective: number, onChange: (value: number) => M) =>
  SliderRow(h, { key: "opacity", label, value, effective, min: 0, max: 1, step: 0.05, format: ratio, onChange })

/**
 * The Colors tab: one section per diagram part, each with its color rows and
 * opacity. Hidden while SHOW_COLOR_CONTROLS is false (owner decision); the
 * code stays so the tab can come back.
 */
export const ColorControls = <M>(h: Html.H<M>, { style, onPatch, sections }: ColorControlsProps<M>) => {
  // Effective inherited values, resolved through the shortcut chain the
  // renderer uses: per-element > shortcut > built-in default.
  const accent = style.accent ?? DEFAULTS.accent
  const fragmentAccent = style.fragmentAccent ?? DEFAULTS.fragmentAccent
  const participantFill = style.participantFill ?? DEFAULTS.participantFill
  // The label follows the frame's own color when one is set; otherwise its
  // default takes the text role (renderer: resolveSequenceColors).
  const fragmentLabelText = style.fragment?.stroke ?? style.fragmentAccent ?? DEFAULTS.fragmentLabelText

  return h.div.children(
    RailSection(h, {
      id: "colors:quick",
      title: "Quick",
      hasOverrides: defined(style.accent, style.fragmentAccent, style.participantFill, style.scale),
      onReset: onPatch({ accent: null, fragmentAccent: null, participantFill: null, scale: null }),
      sections,
      children: [
        ColorRow(h, { key: "accent", label: "Accent", value: style.accent, effective: DEFAULTS.accent, onChange: (value) => onPatch({ accent: value }) }),
        ColorRow(h, { key: "fragment-accent", label: "Fragment accent", value: style.fragmentAccent, effective: DEFAULTS.fragmentAccent, onChange: (value) => onPatch({ fragmentAccent: value }) }),
        ColorRow(h, { key: "participant-fill", label: "Participant fill", value: style.participantFill, effective: DEFAULTS.participantFill, onChange: (value) => onPatch({ participantFill: value }) }),
        SliderRow(h, { key: "scale", label: "Scale", value: style.scale, effective: 1, min: 0.6, max: 1.8, step: 0.05, format: (value) => `${ratio(value)}×`, onChange: (value) => onPatch({ scale: value }) }),
      ],
    }),
    RailSection(h, {
      id: "colors:surface",
      title: "Surface",
      hasOverrides: defined(style.surface?.background),
      onReset: onPatch({ surface: { background: null } }),
      sections,
      children: [ColorRow(h, { key: "background", label: "Background", value: style.surface?.background, effective: DEFAULTS.background, onChange: (value) => onPatch({ surface: { background: value } }) })],
    }),
    RailSection(h, {
      id: "colors:participants",
      title: "Participants",
      hasOverrides: defined(style.participant?.fill, style.participant?.stroke, style.participant?.text, style.participant?.opacity),
      onReset: onPatch({ participant: { fill: null, stroke: null, text: null, opacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "fill", label: "Fill", value: style.participant?.fill, effective: participantFill, onChange: (value) => onPatch({ participant: { fill: value } }) }),
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.participant?.stroke, effective: accent, onChange: (value) => onPatch({ participant: { stroke: value } }) }),
        ColorRow(h, { key: "text", label: "Text", value: style.participant?.text, effective: DEFAULTS.text, onChange: (value) => onPatch({ participant: { text: value } }) }),
        Opacity(h, "Opacity", style.participant?.opacity, 1, (value) => onPatch({ participant: { opacity: value } })),
      ],
    }),
    RailSection(h, {
      id: "colors:lifelines",
      title: "Lifelines",
      hasOverrides: defined(style.lifeline?.stroke, style.lifeline?.opacity),
      onReset: onPatch({ lifeline: { stroke: null, opacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.lifeline?.stroke, effective: accent, onChange: (value) => onPatch({ lifeline: { stroke: value } }) }),
        Opacity(h, "Opacity", style.lifeline?.opacity, 1, (value) => onPatch({ lifeline: { opacity: value } })),
      ],
    }),
    RailSection(h, {
      id: "colors:messages",
      title: "Messages",
      hasOverrides: defined(style.message?.stroke, style.message?.text, style.message?.opacity),
      onReset: onPatch({ message: { stroke: null, text: null, opacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.message?.stroke, effective: accent, onChange: (value) => onPatch({ message: { stroke: value } }) }),
        ColorRow(h, { key: "text", label: "Text", value: style.message?.text, effective: DEFAULTS.text, onChange: (value) => onPatch({ message: { text: value } }) }),
        Opacity(h, "Opacity", style.message?.opacity, 1, (value) => onPatch({ message: { opacity: value } })),
      ],
    }),
    RailSection(h, {
      id: "colors:activations",
      title: "Activations",
      hasOverrides: defined(style.activation?.fill, style.activation?.stroke, style.activation?.opacity),
      onReset: onPatch({ activation: { fill: null, stroke: null, opacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "fill", label: "Fill", value: style.activation?.fill, effective: DEFAULTS.activationFill, onChange: (value) => onPatch({ activation: { fill: value } }) }),
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.activation?.stroke, effective: DEFAULTS.activationStroke, onChange: (value) => onPatch({ activation: { stroke: value } }) }),
        Opacity(h, "Opacity", style.activation?.opacity, 1, (value) => onPatch({ activation: { opacity: value } })),
      ],
    }),
    RailSection(h, {
      id: "colors:fragments",
      title: "Fragments",
      hasOverrides: defined(style.fragment?.stroke, style.fragment?.labelFill, style.fragment?.labelText, style.fragment?.bodyOpacity),
      onReset: onPatch({ fragment: { stroke: null, labelFill: null, labelText: null, bodyOpacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.fragment?.stroke, effective: fragmentAccent, onChange: (value) => onPatch({ fragment: { stroke: value } }) }),
        ColorRow(h, { key: "label-fill", label: "Label fill", value: style.fragment?.labelFill, effective: style.surface?.background ?? DEFAULTS.background, onChange: (value) => onPatch({ fragment: { labelFill: value } }) }),
        ColorRow(h, { key: "label-text", label: "Label text", value: style.fragment?.labelText, effective: fragmentLabelText, onChange: (value) => onPatch({ fragment: { labelText: value } }) }),
        Opacity(h, "Body opacity", style.fragment?.bodyOpacity, 0, (value) => onPatch({ fragment: { bodyOpacity: value } })),
      ],
    }),
    RailSection(h, {
      id: "colors:notes",
      title: "Notes",
      hasOverrides: defined(style.note?.fill, style.note?.stroke, style.note?.opacity),
      onReset: onPatch({ note: { fill: null, stroke: null, opacity: null } }),
      sections,
      children: [
        ColorRow(h, { key: "fill", label: "Fill", value: style.note?.fill, effective: participantFill, onChange: (value) => onPatch({ note: { fill: value } }) }),
        ColorRow(h, { key: "stroke", label: "Stroke", value: style.note?.stroke, effective: accent, onChange: (value) => onPatch({ note: { stroke: value } }) }),
        Opacity(h, "Opacity", style.note?.opacity, 1, (value) => onPatch({ note: { opacity: value } })),
      ],
    }),
  )
}
