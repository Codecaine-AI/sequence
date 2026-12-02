// generated from src/_components/EditorPage/_components/DraftEditor/_components/SaveNotice/index.tsx@448d6c8ab243d5ccffeee11f3fdb7f367b66af96157a54096d7cbd2c46fe8cd4
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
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

export type SaveNoticeProps = {
  saved: boolean;
};

export const SaveNotice = <M>(h: Html.H<M>, { saved }: SaveNoticeProps) => {
  return (
    h.span.class("save-notice").attr("aria-live", "polite").children(viewChild(saved ? "Saved" : ""))
  );
}
