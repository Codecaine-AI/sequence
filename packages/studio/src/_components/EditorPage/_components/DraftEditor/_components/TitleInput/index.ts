import { Html } from "@effect/ui/html"
import "./styles.css"

/** The title field: Enter and Escape blur it, and a blur commits it. */
export const TitleField = Html.ref("TitleField", "input")

export type TitleInputProps<M> = {
  value: string
  onInput: (value: string) => M
  /** Enter commits the title, Escape puts the saved one back; both end the edit. */
  onKeyDown: (key: Html.KeyPayload) => M | undefined
  /** Leaving the field commits a non-empty new title. */
  onBlur: M
}

/**
 * The editable draft title in the topbar h1. Blur or Enter commits a
 * non-empty new title; Escape, or an empty title, restores the saved one.
 */
export const TitleInput = <M>(h: Html.H<M>, { value, onInput, onKeyDown, onBlur }: TitleInputProps<M>) =>
  h.input
    .ref(TitleField)
    .class("title-input")
    .value(value)
    .attr("aria-label", "Draft title")
    .attr("spellcheck", "false")
    .on("input", ({ value }) => onInput(value))
    .on("blur", onBlur)
    .on("keydown", onKeyDown)
