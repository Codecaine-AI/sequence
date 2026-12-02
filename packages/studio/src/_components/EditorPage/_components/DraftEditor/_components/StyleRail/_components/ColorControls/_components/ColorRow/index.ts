import type { Html } from "@effect/ui/html"
import "./styles.css"

import { validColor } from "./utils"

export type ColorRowProps<M> = {
  key: string
  label: string
  /** The explicitly set value; undefined = inherited. */
  value: string | undefined
  /** Resolved inherited color shown while unset. */
  effective: string
  onChange: (value: string) => M
}

/** Color row: label, hex readout (grayed while inherited), native swatch. */
export const ColorRow = <M>(h: Html.H<M>, { key, label, value, effective, onChange }: ColorRowProps<M>) => {
  const shown = validColor(value ?? effective)
  return h.label.key(key).class("rail-row rail-row--color").children(
    h.span.class("rail-row-label").children(label),
    h.span.class("rail-value", value === undefined && "rail-value--inherited").children(shown),
    h.input.class("rail-swatch").attr("type", "color").value(shown).on("input", ({ value }) => onChange(value)),
  )
}
