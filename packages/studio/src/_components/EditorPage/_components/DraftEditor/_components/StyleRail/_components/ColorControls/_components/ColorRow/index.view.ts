// generated from src/_components/EditorPage/_components/DraftEditor/_components/StyleRail/_components/ColorControls/_components/ColorRow/index.tsx@71d03d4b50c3466cbf5976045920166d2e9dff5a5d9d0c17a623f8674690692a
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
import "./styles.css"
import { validColor } from "./utils"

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

export type ColorRowProps<M> = {
  label: string;
  /** The explicitly set value; undefined = inherited. */
  value: string | undefined;
  /** Resolved inherited color shown while unset. */
  effective: string;
  onChange: (value: string) => M;
};

export const ColorRow = <M>(h: Html.H<M>, { label, value, effective, onChange }: ColorRowProps<M>) => {
  const shown = validColor(value ?? effective);
  return (
    h.label.class("rail-row rail-row--color").children(h.span.class("rail-row-label").children(viewChild(label)), h.span.class(viewAttr(value === undefined
            ? "rail-value rail-value--inherited"
            : "rail-value")).children(viewChild(shown)), h.input.class("rail-swatch").on("input", ({ value }) => onChange(value)).attr("type", "color").value(viewAttr(shown) ?? ""))
  );
}
