import type { View } from "@effect/ui"
import { Html } from "@effect/ui/html"

/** The inspector's close button: focus moves to it when the panel opens. */
export const InspectorClose = Html.ref("InspectorClose", "button")

export type InspectorProps<M, C extends View.Children<M>> = {
  id: string
  title: string
  onClose: M
  /** A key pressed inside the panel: Escape closes it. */
  onKeyDown: (key: Html.KeyPayload) => M | undefined
  children: C
}

export const Inspector = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  { id, title, onClose, onKeyDown, children }: InspectorProps<M, C>,
) =>
  h.aside
    .class("ds-inspector")
    .id(id)
    .attr("aria-label", title)
    .on("keydown", onKeyDown)
    .children(
      h.div.class("ds-inspector-header").children(
        h.h2.class("ds-inspector-title").children(title),
        h.button
          .ref(InspectorClose)
          .attr("type", "button")
          .class("ds-shell-icon-button")
          .attr("aria-label", `Close ${title}`)
          .on("click", onClose)
          .children(
            h.svg
              .attrs({
                viewBox: "0 0 24 24",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "1.75",
                "stroke-linecap": "round",
                "stroke-linejoin": "round",
                "aria-hidden": "true",
              })
              .children(h.path.attr("d", "M6 6l12 12M18 6 6 18")),
          ),
      ),
      h.div.class("ds-inspector-body").children(children),
    )
