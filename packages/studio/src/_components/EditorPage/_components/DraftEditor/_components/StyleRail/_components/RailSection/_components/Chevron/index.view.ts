// generated from src/_components/EditorPage/_components/DraftEditor/_components/StyleRail/_components/RailSection/_components/Chevron/index.tsx@857b9b7a561f3486426d0950a1fdefe001ab3c65d288b494ff09fbd6b3feb71e
// Rules V-VIEW, V-ATTR, V-EVENT, V-CHILD and V-LIST. Do not edit: fix the rule instead.

import type { Html } from "@effect/ui/html"
import "./styles.css"

// A React attribute value: null, undefined and booleans leave the attribute out.
const viewAttr = (value: unknown): string | undefined =>
  value === null || value === undefined || typeof value === "boolean" ? undefined : String(value)

export type ChevronProps = {
  open: boolean;
};

export const Chevron = <M>(h: Html.H<M>, { open }: ChevronProps) => {
  return (
    h.svg.attr("aria-hidden", "true").class(viewAttr(open ? "rail-chevron" : "rail-chevron rail-chevron--closed")).attr("fill", "none").attr("height", "10").attr("viewBox", "0 0 10 10").attr("width", "10").children(h.path.attr("d", "M2 3.5 L5 6.5 L8 3.5").attr("stroke", "currentColor").attr("stroke-linecap", "round").attr("stroke-linejoin", "round").attr("stroke-width", "1.5"))
  );
}
