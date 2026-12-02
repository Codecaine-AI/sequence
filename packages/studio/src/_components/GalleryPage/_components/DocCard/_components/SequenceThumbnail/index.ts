import { SequenceDiagram, type SequenceDocument } from "@codecaine-ai/sequence"
import type { Html } from "@effect/ui/html"
import "./styles.css"

/**
 * A live, scaled-down diagram clipped inside the card. Spans (not divs)
 * because the whole card is a <button>; everything is display: block in CSS.
 * `key` names the diagram among the app's diagrams.
 */
export const SequenceThumbnail = <M>(h: Html.H<M>, { key, document }: { key: string; document: SequenceDocument }) =>
  h.span.class("card-thumb").attr("aria-hidden", "true").children(
    h.span.class("card-thumb-inner").children(SequenceDiagram(h, { key, props: { document } })),
  )
