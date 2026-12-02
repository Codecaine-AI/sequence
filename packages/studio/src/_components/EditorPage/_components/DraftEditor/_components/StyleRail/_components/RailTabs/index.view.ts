// generated from src/_components/EditorPage/_components/DraftEditor/_components/StyleRail/_components/RailTabs/index.tsx@afc56bc64231b149f0cadbc634e4bcf6c194aa55c6579c28c1df8151d99bdfd8
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
import "./styles.css"
import type { RailTab } from "../../types"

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

export type RailTabsProps<M> = {
  tabs: readonly RailTab[];
  selected: RailTab;
  onSelect: (tab: RailTab) => M;
};

export const RailTabs = <M>(h: Html.H<M>, { tabs, selected, onSelect }: RailTabsProps<M>) => {
  return (
    h.div.class("rail-tabs").attr("role", "tablist").children(viewChild(tabs.map((id) => (
        h.button.key(String(id)).attr("aria-selected", viewAria(selected === id) as Html.Attributes["aria-selected"]).class(viewAttr(selected === id ? "rail-tab rail-tab--active" : "rail-tab")).on("click", () => onSelect(id)).attr("role", "tab").attr("type", "button").children(viewChild(id === "colors" ? "Colors" : "Layout"))
      ))))
  );
}
