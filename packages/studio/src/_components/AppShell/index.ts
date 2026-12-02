import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

import { Inspector } from "./_components/Inspector"
import { Sidebar, type NavSection } from "./_components/Sidebar"
import { Topbar } from "./_components/Topbar"
import { INSPECTOR_ID } from "./constants"

export { InspectorClose } from "./_components/Inspector"
export type { NavSection } from "./_components/Sidebar"
export { resolveNav } from "./_components/Sidebar"

/** Content measure of `.ds-main`. Omit it for the default (`wide`). */
type Lane = "text" | "code" | "wide" | "full"

export type ShellProps<
  M,
  T extends View.Children<M>,
  A extends View.Children<M>,
  I extends View.Children<M>,
  C extends View.Children<M>,
> = {
  appName: string
  /** Nav config, usually passed through `resolveNav(sections, pathname)`. */
  sections: NavSection[]
  /** Page title: the topbar `h1`. */
  title: T
  /** Topbar buttons, right-aligned. */
  actions: A
  lane: Lane | undefined
  collapsed: boolean
  /** Toggle shortcut for the tooltip: ⌘\ or Ctrl+\. */
  shortcut: string
  onToggleSidebar: M
  onNavigate: (href: string) => M
  /** The right-hand panel, while a page has one. Closed, it stays in the page so it can slide out. */
  inspector:
    | {
      title: string
      open: boolean
      onClose: M
      onKeyDown: (key: Html.KeyPayload) => M | undefined
      content: I
    }
    | undefined
  children: C
}

/** The design-system app shell: sidebar, topbar, main and the optional inspector. */
export const Shell = <
  M,
  T extends View.Children<M>,
  A extends View.Children<M>,
  I extends View.Children<M>,
  C extends View.Children<M>,
>(h: Html.H<M>, props: ShellProps<M, T, A, I, C>) =>
  h.div
    .class("ds-shell")
    .attr("data-sidebar", props.collapsed ? "collapsed" : "expanded")
    .attr("data-inspector", props.inspector?.open === true ? "open" : "closed")
    .children(
      h.a.class("ds-skip-link").attr("href", "#ds-main").children("Skip to content"),
      Sidebar(h, {
        id: "ds-sidebar",
        appName: props.appName,
        sections: props.sections,
        collapsed: props.collapsed,
        onToggle: props.onToggleSidebar,
        shortcut: props.shortcut,
        onNavigate: props.onNavigate,
      }),
      h.div.class("ds-workspace").children(
        Topbar(h, { title: props.title, actions: props.actions }),
        h.main.class("ds-main").id("ds-main").attr("tabindex", "-1").attr("data-lane", props.lane).children(props.children),
      ),
      props.inspector !== undefined &&
        Inspector(h, {
          id: INSPECTOR_ID,
          title: props.inspector.title,
          onClose: props.inspector.onClose,
          onKeyDown: props.inspector.onKeyDown,
          children: props.inspector.content,
        }),
    )
