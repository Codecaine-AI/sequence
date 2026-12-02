import type { Html } from "@effect/ui/html"

import type { ParseState, ProgramError } from "../../../../types"
import "./styles.css"

export type ProgramStatusProps = {
  parseState: ParseState
  errors: ReadonlyArray<ProgramError>
}

/** The program's parse status under the text: checking, valid, or its errors by line. */
export const ProgramStatus = <M>(h: Html.H<M>, { parseState, errors }: ProgramStatusProps) =>
  h.div
    .id("program-status")
    .class("program-status", `status-${parseState}`)
    .attr("aria-live", "polite")
    // A long error list scrolls: focusable then, so a keyboard can scroll it.
    .attr("tabindex", errors.length > 0 ? "0" : undefined)
    .children(
      parseState === "pending"
        ? h.p.children("Checking program…")
        : errors.length > 0
        ? [
          h.p.key("title").class("status-title").children("Fix the program to update the preview."),
          h.ul.key("errors").children(
            errors.map((error, index) =>
              h.li.key(`${error.line}:${error.message}:${index}`).children(
                h.strong.children(`Line ${error.line}:`),
                ` ${error.message}`,
              )
            ),
          ),
        ]
        : h.p.children("Program is valid."),
    )
