import type { Html } from "@effect/ui/html"
import "./styles.css"

import type { ParseState, ProgramError } from "../../types"
import { ProgramStatus } from "./_components/ProgramStatus"

export type ProgramSidebarProps<M> = {
  program: string
  onProgramInput: (program: string) => M
  parseState: ParseState
  errors: ReadonlyArray<ProgramError>
  onFormat: M
}

/** The Program pane: the sequence program's text, Format, and its parse status. */
export const ProgramSidebar = <M>(h: Html.H<M>, { program, onProgramInput, parseState, errors, onFormat }: ProgramSidebarProps<M>) =>
  h.section.class("program-sidebar").attr("aria-label", "Program").children(
    h.div.class("sidebar-head").children(
      h.span.class("micro-label").children("Program"),
      h.button
        .attr("type", "button")
        .class("btn btn-outline btn-compact")
        .on("click", onFormat)
        .disabled(parseState === "error")
        .children("Format"),
    ),
    h.textarea
      .class("program-editor")
      .value(program)
      .on("input", ({ value }) => onProgramInput(value))
      .attr("spellcheck", "false")
      .attr("aria-label", "Sequence program")
      .attr("aria-invalid", parseState === "error" ? "true" : "false")
      .attr("aria-describedby", "program-status"),
    ProgramStatus(h, { parseState, errors }),
  )
