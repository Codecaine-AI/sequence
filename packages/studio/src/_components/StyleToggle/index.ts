import { Html } from "@effect/ui/html"

import { INSPECTOR_ID } from "../AppShell/constants"

/** The Style toggle: closing the inspector from inside returns focus to it. */
export const StyleToggleButton = Html.ref("StyleToggleButton", "button")

/** The topbar button that opens and closes the Style inspector. */
export const StyleToggle = <M>(h: Html.H<M>, { open, onToggle }: { open: boolean; onToggle: M }) =>
  h.button
    .key("style-toggle")
    .ref(StyleToggleButton)
    .attr("type", "button")
    .class("ds-shell-button")
    .attr("aria-expanded", open ? "true" : "false")
    .attr("aria-controls", INSPECTOR_ID)
    .on("click", onToggle)
    .children("Style")
