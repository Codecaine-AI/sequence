import type { Html } from "@effect/ui/html"
import { Schema } from "effect"

import { Icon } from "../../shared/_components/Icon"

export const Theme = Schema.Literals(["light", "dark"])
export type Theme = typeof Theme.Type

/** The topbar's theme toggle: pressed while the page is dark. */
export const ThemeToggle = <M>(h: Html.H<M>, { theme, onToggle }: { theme: Theme; onToggle: M }) =>
  h.button
    // One key on every page, so the toggle keeps its element, and its focus, when the page changes.
    .key("theme-toggle")
    .attr("type", "button")
    .class("ds-shell-icon-button")
    .attr("aria-pressed", theme === "dark" ? "true" : "false")
    .attr("aria-label", "Dark theme")
    .attr("title", "Dark theme")
    .on("click", onToggle)
    .children(Icon(h, "moon"))
