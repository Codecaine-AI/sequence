// generated from src/_components/EditorPage/_components/DraftEditor/_components/ProgramSidebar/_components/ProgramStatus/index.tsx@828b350e9013cb73e4df26d937b2fcc2ac6cf98d2220ef2d93d577ed9b9b3025
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
import type { ParseState, ProgramError } from "@/_components/EditorPage/_components/DraftEditor/types"
import "./styles.css"

// A React child as an Effect UI child: a number is text, a boolean renders nothing, and nested lists are flattened.
type ViewFlat<T> = T extends ReadonlyArray<infer U> ? ViewFlat<U> : T
type ViewChild<T> = T extends number ? string : T extends boolean ? undefined : T extends ReadonlyArray<infer U> ? Array<ViewFlat<ViewChild<U>>> : T
const viewChild = <T>(value: T): ViewChild<T> =>
  (Array.isArray(value)
    ? value.flat(Infinity).map(viewChild)
    : typeof value === "number"
    ? String(value)
    : typeof value === "boolean"
    ? undefined
    : value) as ViewChild<T>

// A React attribute value: null, undefined and booleans leave the attribute out.
const viewAttr = (value: unknown): string | undefined =>
  value === null || value === undefined || typeof value === "boolean" ? undefined : String(value)

export type ProgramStatusProps = {
  parseState: ParseState;
  errors: ProgramError[];
};

export const ProgramStatus = <M>(h: Html.H<M>, { parseState, errors }: ProgramStatusProps) => {
  return (
    h.div.attr("id", "program-status").class(`program-status status-${parseState}`).attr("aria-live", "polite").attr("tabindex", viewAttr(errors.length > 0 ? 0 : undefined)).children(viewChild(parseState === "pending" ? (
        h.p.children("Checking program…")
      ) : errors.length > 0 ? (
        [h.p.class("status-title").children("Fix the program to update the preview."), h.ul.children(viewChild(errors.map((error, index) => (
              h.li.key(String(`${error.line}:${error.message}:${index}`)).children(h.strong.children("Line ", viewChild(error.line), ":"), " ", viewChild(error.message))
            ))))]
      ) : (
        h.p.children("Program is valid.")
      )))
  );
}
