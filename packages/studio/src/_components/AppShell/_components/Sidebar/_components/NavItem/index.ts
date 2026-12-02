import type { Html } from "@effect/ui/html"

import { Icon } from "../../../../../../shared/_components/Icon"
import type { NavItemConfig } from "../../types"

export type NavItemProps<M> = {
  item: NavItemConfig
  /** In the icon rail the label is hidden, so the row carries a native tooltip. */
  collapsed: boolean
  /** The pages have no URLs, so a nav row is a button that switches the in-memory route. */
  onNavigate: (href: string) => M
}

export const NavItem = <M>(h: Html.H<M>, { item, collapsed, onNavigate }: NavItemProps<M>) =>
  h.button
    .attr("type", "button")
    .class("ds-nav-item")
    .attr("aria-current", item.current ? "page" : undefined)
    .attr("data-active", item.active && !item.current ? "true" : undefined)
    .attr("title", collapsed ? item.label : undefined)
    .on("click", () => onNavigate(item.href))
    .children(
      item.icon !== undefined && h.span.class("ds-nav-icon").attr("aria-hidden", "true").children(Icon(h, item.icon)),
      h.span.class("ds-nav-label").children(item.label),
    )
