import type { Html } from "@effect/ui/html"
import "./styles.css"

/** The section toggle's chevron: points down while open, right while closed. */
export const Chevron = <M>(h: Html.H<M>, open: boolean) =>
  h.svg
    .attr("aria-hidden", "true")
    .class("rail-chevron", !open && "rail-chevron--closed")
    .attrs({ fill: "none", height: "10", viewBox: "0 0 10 10", width: "10" })
    .children(
      h.path.attrs({
        d: "M2 3.5 L5 6.5 L8 3.5",
        stroke: "currentColor",
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
        "stroke-width": "1.5",
      }),
    )
