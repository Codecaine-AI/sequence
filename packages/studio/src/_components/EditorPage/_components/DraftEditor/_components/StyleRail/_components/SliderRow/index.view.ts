// generated from src/_components/EditorPage/_components/DraftEditor/_components/StyleRail/_components/SliderRow/index.tsx@28b2ff808c2e14ba8c87dca1c1ad6284ab4297176b22f73bf65e17d70bc963f7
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

// A React attribute value: null, undefined and booleans leave the attribute out.
const viewAttr = (value: unknown): string | undefined =>
  value === null || value === undefined || typeof value === "boolean" ? undefined : String(value)

export type SliderRowProps<M> = {
  label: string;
  value: number | undefined;
  effective: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => M;
};

export const SliderRow = <M>(h: Html.H<M>, {
  label,
  value,
  effective,
  min,
  max,
  step,
  format,
  onChange,
}: SliderRowProps<M>) => {
  const shown = value ?? effective;
  return (
    h.label.class("rail-row rail-row--slider").children(h.span.class("rail-slider-head").children(h.span.class("rail-row-label").children(viewChild(label)), h.span.class(viewAttr(value === undefined
              ? "rail-value rail-value--inherited"
              : "rail-value")).children(viewChild(format(shown)))), h.input.class("rail-range").attr("max", viewAttr(max)).attr("min", viewAttr(min)).on("input", ({ value }) => onChange(Number(value))).attr("step", viewAttr(step)).attr("type", "range").value(viewAttr(shown) ?? ""))
  );
}
