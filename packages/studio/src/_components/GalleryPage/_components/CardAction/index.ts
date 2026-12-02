import type { Html } from "@effect/ui/html"
import "./styles.css"

export type CardActionProps<M> = {
  label: string
  ariaLabel: string
  danger: boolean
  onActivate: M
}

/** A small button over a gallery card, such as Rename or Delete. */
export const CardAction = <M>(h: Html.H<M>, { label, ariaLabel, danger, onActivate }: CardActionProps<M>) =>
  h.button
    .attr("type", "button")
    .attr("aria-label", ariaLabel)
    .class("card-action", danger && "danger")
    .on("click", onActivate)
    .children(label)
