import type { Html } from "@effect/ui/html"

export type IconName = "gallery" | "moon"

// Studio glyphs on a 24px grid, drawn like the template's icon set: strokes in
// currentColor, so the shell colors them (muted rows, accent when current).
const Glyph = <M>(h: Html.H<M>, name: IconName) =>
  name === "gallery"
    ? [
      h.rect.attrs({ x: "4", y: "4", width: "7", height: "7", rx: "1.5" }).key("a"),
      h.rect.attrs({ x: "13", y: "4", width: "7", height: "7", rx: "1.5" }).key("b"),
      h.rect.attrs({ x: "4", y: "13", width: "7", height: "7", rx: "1.5" }).key("c"),
      h.rect.attrs({ x: "13", y: "13", width: "7", height: "7", rx: "1.5" }).key("d"),
    ]
    : [h.path.attr("d", "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z").key("moon")]

export const Icon = <M>(h: Html.H<M>, name: IconName) =>
  h.svg
    .attrs({
      width: "24",
      height: "24",
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.75",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
    })
    .children(Glyph(h, name))
