import type { Html } from "@effect/ui/html"

import type { NavItemConfig } from "../../types"

export type SubNavProps<M> = {
  /** Its key among the parent's children. */
  key: string
  /** Name of the parent section; labels the group. */
  label: string
  items: NavItemConfig[]
  onNavigate: (href: string) => M
}

/** Rows under the section that holds the current page. The studio's nav has two levels. */
export const SubNav = <M>(h: Html.H<M>, { key, label, items, onNavigate }: SubNavProps<M>) =>
  h.div
    .key(key)
    .class("ds-subnav")
    .attr("role", "group")
    .attr("aria-label", label)
    .children(items.map((item) =>
      h.button
        .key(item.id)
        .attr("type", "button")
        .class("ds-subnav-item")
        .attr("aria-current", item.current ? "page" : undefined)
        .attr("data-active", item.active && !item.current ? "true" : undefined)
        .on("click", () => onNavigate(item.href))
        .children(item.label)
    ))
