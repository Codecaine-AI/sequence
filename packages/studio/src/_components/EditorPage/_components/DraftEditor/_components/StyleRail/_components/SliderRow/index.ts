import type { Html } from "@effect/ui/html"
import "./styles.css"

export type SliderRowProps<M> = {
  key: string
  label: string
  value: number | undefined
  effective: number
  min: number
  max: number
  step: number
  format: (value: number) => string
  onChange: (value: number) => M
}

/** Slider row for lengths, opacities, and scale, with a numeric readout. */
export const SliderRow = <M>(h: Html.H<M>, { key, label, value, effective, min, max, step, format, onChange }: SliderRowProps<M>) => {
  const shown = value ?? effective
  return h.label.key(key).class("rail-row rail-row--slider").children(
    h.span.class("rail-slider-head").children(
      h.span.class("rail-row-label").children(label),
      h.span.class("rail-value", value === undefined && "rail-value--inherited").children(format(shown)),
    ),
    h.input
      .class("rail-range")
      .attr("max", String(max))
      .attr("min", String(min))
      .attr("step", String(step))
      .attr("type", "range")
      .value(String(shown))
      .on("input", ({ value }) => onChange(Number(value))),
  )
}
