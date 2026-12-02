// generated from src/shared/_components/Icon/index.tsx@eec6c3976887571ab3a9ecc239ee8619c1165de73e71494078ad5f8a9228db4e
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"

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

export type IconName = "gallery" | "moon";

export type IconProps = {
  name: IconName;
};

const glyphs = <M>(h: Html.H<M>): Record<IconName, View.Input<M>> => ({
  gallery: (
    [h.rect.attr("x", "4").attr("y", "4").attr("width", "7").attr("height", "7").attr("rx", "1.5"), h.rect.attr("x", "13").attr("y", "4").attr("width", "7").attr("height", "7").attr("rx", "1.5"), h.rect.attr("x", "4").attr("y", "13").attr("width", "7").attr("height", "7").attr("rx", "1.5"), h.rect.attr("x", "13").attr("y", "13").attr("width", "7").attr("height", "7").attr("rx", "1.5")]
  ),
  moon: h.path.attr("d", "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"),
})

export const Icon = <M>(h: Html.H<M>, { name }: IconProps) => {
  return (
    h.svg.attr("width", "24").attr("height", "24").attr("viewBox", "0 0 24 24").attr("fill", "none").attr("stroke", "currentColor").attr("stroke-width", "1.75").attr("stroke-linecap", "round").attr("stroke-linejoin", "round").attr("aria-hidden", "true").attr("focusable", "false").children(viewChild(glyphs(h)[name]))
  );
}
