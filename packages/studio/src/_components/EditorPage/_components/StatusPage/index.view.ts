// generated from src/_components/EditorPage/_components/StatusPage/index.tsx@7f88f4345a7d2f92ee3c5fdcbd5ba8b2588abcccc8c9806b7a178ac0fd49dcfc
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

export type StatusPageProps<M> = {
  message: string;
  onBack: () => M;
};

export const StatusPage = <M>(h: Html.H<M>, { message, onBack }: StatusPageProps<M>) => {
  return (
    h.div.class("status-page").children(h.p.children(viewChild(message)), h.button.attr("type", "button").class("btn btn-outline").on("click", onBack).children("Back to gallery"))
  );
}
