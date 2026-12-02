// generated from src/_components/GalleryPage/_components/CardAction/index.tsx@775fdb27ec1f7a6b28b7db669976eb69a5af03485b23d7473adcd5defc8207de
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

// A React aria-, data- or booleanish value: booleans render as "true" and "false".
const viewAria = (value: unknown): string | undefined => (value === null || value === undefined ? undefined : String(value))

export type CardActionProps<M> = {
  label: string;
  ariaLabel: string;
  danger?: boolean;
  onActivate: () => M;
};

export const CardAction = <M>(h: Html.H<M>, {
  label,
  ariaLabel,
  danger = false,
  onActivate,
}: CardActionProps<M>) => {
  return (
    h.button.attr("type", "button").attr("aria-label", viewAria(ariaLabel) as Html.Attributes["aria-label"]).class(viewAttr(danger ? "card-action danger" : "card-action")).on("click", onActivate).children(viewChild(label))
  );
}
