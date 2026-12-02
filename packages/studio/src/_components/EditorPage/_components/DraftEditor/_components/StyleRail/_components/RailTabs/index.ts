import type { Html } from "@effect/ui/html"
import "./styles.css"

import type { RailTab } from "../../types"

export type RailTabsProps<M> = {
  tabs: ReadonlyArray<RailTab>
  selected: RailTab
  onSelect: (tab: RailTab) => M
}

/** The rail's pill tabs (Colors / Layout). Rendered only while both tabs show. */
export const RailTabs = <M>(h: Html.H<M>, { tabs, selected, onSelect }: RailTabsProps<M>) =>
  h.div.class("rail-tabs").attr("role", "tablist").children(
    tabs.map((id) =>
      h.button
        .key(id)
        .attr("aria-selected", selected === id ? "true" : "false")
        .class("rail-tab", selected === id && "rail-tab--active")
        .on("click", onSelect(id))
        .attr("role", "tab")
        .attr("type", "button")
        .children(id === "colors" ? "Colors" : "Layout")
    ),
  )
