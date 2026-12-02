import type { Html } from "@effect/ui/html"
import "./styles.css"

export type StatusPageProps<M> = {
  message: string
  onBack: M
}

/** A plain page inside the shell's main: a message and the way back. */
export const StatusPage = <M>(h: Html.H<M>, { message, onBack }: StatusPageProps<M>) =>
  h.div.class("status-page").children(
    h.p.children(message),
    h.button.attr("type", "button").class("btn btn-outline").on("click", onBack).children("Back to gallery"),
  )
