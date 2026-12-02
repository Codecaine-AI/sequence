// generated from src/_components/EditorPage/_components/DraftEditor/_components/ProgramSidebar/index.tsx@6dfd77204a8915501eaea9a59542489abc9e3fb84d8196a9cad9531cd5ccf62a
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
import "./styles.css"
import type { ParseState, ProgramError } from "../../types"
import { ProgramStatus } from "./_components/ProgramStatus/index.view.ts"

// A React attribute value: null, undefined and booleans leave the attribute out.
const viewAttr = (value: unknown): string | undefined =>
  value === null || value === undefined || typeof value === "boolean" ? undefined : String(value)

// A React aria-, data- or booleanish value: booleans render as "true" and "false".
const viewAria = (value: unknown): string | undefined => (value === null || value === undefined ? undefined : String(value))

export type ProgramSidebarProps<M> = {
  program: string;
  onProgramChange: (event: unknown) => M;
  parseState: ParseState;
  errors: ProgramError[];
  onFormat: () => M;
};

export const ProgramSidebar = <M>(h: Html.H<M>, {
  program,
  onProgramChange,
  parseState,
  errors,
  onFormat,
}: ProgramSidebarProps<M>) => {
  return (
    h.section.class("program-sidebar").attr("aria-label", "Program").children(h.div.class("sidebar-head").children(h.span.class("micro-label").children("Program"), h.button.attr("type", "button").class("btn btn-outline btn-compact").on("click", onFormat).disabled(Boolean(parseState === "error")).children("Format")), h.textarea.class("program-editor").value(viewAttr(program) ?? "").on("input", onProgramChange).attr("spellcheck", viewAria(false)).attr("aria-label", "Sequence program").attr("aria-invalid", viewAria(parseState === "error") as Html.Attributes["aria-invalid"]).attr("aria-describedby", "program-status"), ProgramStatus(h, { parseState: parseState, errors: errors }))
  );
}
