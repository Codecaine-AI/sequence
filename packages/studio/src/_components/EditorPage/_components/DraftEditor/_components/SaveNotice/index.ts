import type { Html } from "@effect/ui/html"
import "./styles.css"

/** "Saved" in the topbar actions; empty but holding its width otherwise. */
export const SaveNotice = <M>(h: Html.H<M>, saved: boolean) =>
  h.span.class("save-notice").attr("aria-live", "polite").children(saved ? "Saved" : "")
