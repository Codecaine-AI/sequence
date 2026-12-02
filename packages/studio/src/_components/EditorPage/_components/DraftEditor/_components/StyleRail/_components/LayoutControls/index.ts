import {
  DEFAULT_MESSAGE_LABEL_GAP,
  DEFAULT_NOTE_PADDING,
  SEQUENCE_LAYOUT,
  type SequenceStyle,
} from "@codecaine-ai/sequence"
import type { Html } from "@effect/ui/html"

import type { PatchSequenceStyle, RailSections } from "../../types"
import { defined, px, ratio } from "../../utils"
import { RailSection } from "../RailSection"
import { SliderRow } from "../SliderRow"

export type LayoutControlsProps<M> = {
  style: SequenceStyle
  onPatch: PatchSequenceStyle<M>
  sections: RailSections<M>
}

/** The Layout tab: the size and density sliders, one section per diagram part. */
export const LayoutControls = <M>(h: Html.H<M>, { style, onPatch, sections }: LayoutControlsProps<M>) =>
  h.div.children(
    RailSection(h, {
      id: "layout:surface",
      title: "Surface",
      hasOverrides: defined(style.surface?.margin, style.surface?.columnGap, style.surface?.rowGap),
      onReset: onPatch({ surface: { margin: null, columnGap: null, rowGap: null } }),
      sections,
      children: [
        SliderRow(h, { key: "margin", label: "Margin", value: style.surface?.margin, effective: SEQUENCE_LAYOUT.MARGIN, min: 0, max: 96, step: 1, format: px, onChange: (value) => onPatch({ surface: { margin: value } }) }),
        SliderRow(h, { key: "column-gap", label: "Column gap", value: style.surface?.columnGap, effective: SEQUENCE_LAYOUT.COLUMN_GAP, min: 40, max: 320, step: 4, format: px, onChange: (value) => onPatch({ surface: { columnGap: value } }) }),
        SliderRow(h, { key: "row-gap", label: "Row gap", value: style.surface?.rowGap, effective: SEQUENCE_LAYOUT.ROW_H, min: 16, max: 120, step: 2, format: px, onChange: (value) => onPatch({ surface: { rowGap: value } }) }),
      ],
    }),
    RailSection(h, {
      id: "layout:participants",
      title: "Participants",
      hasOverrides: defined(style.participant?.padding, style.participant?.cornerRadius),
      onReset: onPatch({ participant: { padding: null, cornerRadius: null } }),
      sections,
      children: [
        SliderRow(h, { key: "padding", label: "Padding", value: style.participant?.padding, effective: SEQUENCE_LAYOUT.HEADER_PAD_X, min: 0, max: 48, step: 1, format: px, onChange: (value) => onPatch({ participant: { padding: value } }) }),
        SliderRow(h, { key: "corner-radius", label: "Corner radius", value: style.participant?.cornerRadius, effective: 0, min: 0, max: 20, step: 1, format: px, onChange: (value) => onPatch({ participant: { cornerRadius: value } }) }),
      ],
    }),
    RailSection(h, {
      id: "layout:lifelines",
      title: "Lifelines",
      hasOverrides: defined(style.lifeline?.dash),
      onReset: onPatch({ lifeline: { dash: null } }),
      sections,
      children: [SliderRow(h, { key: "dash", label: "Dash", value: style.lifeline?.dash, effective: 6, min: 0, max: 24, step: 1, format: (value) => (value === 0 ? "solid" : px(value)), onChange: (value) => onPatch({ lifeline: { dash: value } }) })],
    }),
    RailSection(h, {
      id: "layout:messages",
      title: "Messages",
      hasOverrides: defined(style.message?.labelGap),
      onReset: onPatch({ message: { labelGap: null } }),
      sections,
      children: [SliderRow(h, { key: "label-gap", label: "Label gap", value: style.message?.labelGap, effective: DEFAULT_MESSAGE_LABEL_GAP, min: 0, max: 32, step: 1, format: px, onChange: (value) => onPatch({ message: { labelGap: value } }) })],
    }),
    RailSection(h, {
      id: "layout:activations",
      title: "Activations",
      hasOverrides: defined(style.activation?.width),
      onReset: onPatch({ activation: { width: null } }),
      sections,
      children: [SliderRow(h, { key: "width", label: "Width", value: style.activation?.width, effective: SEQUENCE_LAYOUT.ACTIVATION_W, min: 4, max: 32, step: 1, format: px, onChange: (value) => onPatch({ activation: { width: value } }) })],
    }),
    RailSection(h, {
      id: "layout:fragments",
      title: "Fragments",
      hasOverrides: defined(style.fragment?.padding),
      onReset: onPatch({ fragment: { padding: null } }),
      sections,
      children: [SliderRow(h, { key: "padding", label: "Padding", value: style.fragment?.padding, effective: SEQUENCE_LAYOUT.FRAG_PAD, min: 0, max: 48, step: 1, format: px, onChange: (value) => onPatch({ fragment: { padding: value } }) })],
    }),
    RailSection(h, {
      id: "layout:notes",
      title: "Notes",
      hasOverrides: defined(style.note?.padding),
      onReset: onPatch({ note: { padding: null } }),
      sections,
      children: [SliderRow(h, { key: "padding", label: "Padding", value: style.note?.padding, effective: DEFAULT_NOTE_PADDING, min: 0, max: 48, step: 1, format: px, onChange: (value) => onPatch({ note: { padding: value } }) })],
    }),
    RailSection(h, {
      id: "layout:scale",
      title: "Scale",
      hasOverrides: defined(style.scale),
      onReset: onPatch({ scale: null }),
      sections,
      children: [SliderRow(h, { key: "scale", label: "Scale", value: style.scale, effective: 1, min: 0.6, max: 1.8, step: 0.05, format: (value) => `${ratio(value)}×`, onChange: (value) => onPatch({ scale: value }) })],
    }),
  )
