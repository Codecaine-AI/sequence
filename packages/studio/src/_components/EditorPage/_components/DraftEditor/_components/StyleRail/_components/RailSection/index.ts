import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import "./styles.css"

import type { RailSections } from "../../types"
import { Chevron } from "./_components/Chevron"

export type RailSectionProps<M, C extends View.Children<M>> = {
  id: string
  title: string
  hasOverrides: boolean
  onReset: M
  sections: RailSections<M>
  children: C
}

/**
 * Collapsible rail section: uppercase micro-label + chevron toggle, open
 * state stored per section id. `hasOverrides` surfaces the Reset affordance,
 * which clears exactly this section's fields via null patches.
 */
export const RailSection = <M, C extends View.Children<M>>(
  h: Html.H<M>,
  { id, title, hasOverrides, onReset, sections, children }: RailSectionProps<M, C>,
) => {
  const open = sections.open[id] ?? true
  return h.section.key(id).class("rail-section").children(
    h.div.class("rail-section-head").children(
      h.button
        .attr("aria-expanded", open ? "true" : "false")
        .class("rail-section-toggle")
        .on("click", sections.onToggle(id))
        .attr("type", "button")
        .children(h.span.class("rail-section-title").children(title), Chevron(h, open)),
      hasOverrides &&
        h.button
          .class("rail-reset")
          .on("click", onReset)
          .attr("title", `Reset ${title.toLowerCase()} to inherited values`)
          .attr("type", "button")
          .children("Reset"),
    ),
    open && h.div.class("rail-section-body").children(children),
  )
}
