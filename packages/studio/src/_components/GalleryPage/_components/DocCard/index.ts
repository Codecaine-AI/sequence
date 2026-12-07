import type { PlaceAttrs } from "@codecaine-ai/design-system/place"
import type { SequenceDocument } from "@codecaine-ai/sequence"
import type { View } from "@effect/ui"
import type { Html } from "@effect/ui/html"
import "./styles.css"
import { SequenceThumbnail } from "./_components/SequenceThumbnail"

export type DocCardProps<M, A extends View.Children<M> = readonly []> = {
  key: string
  title: string
  document: SequenceDocument
  /** The card's native tooltip. */
  hint?: string | undefined
  /** A chip beside the title, such as "Example". */
  tag?: string | undefined
  /** Buttons shown over the card on hover and focus. */
  actions?: A | undefined
  onOpen: M
  /** The place id of the stored record the card shows. An example is not a record and has none. */
  place?: PlaceAttrs | undefined
}

/**
 * A gallery card: a button that opens the document. The actions sit beside
 * it in the same frame, not inside it, since a button cannot nest.
 */
export const DocCard = <M, A extends View.Children<M> = readonly []>(
  h: Html.H<M>,
  { key, title, document, hint, tag, actions, onOpen, place }: DocCardProps<M, A>,
) =>
  h.div.key(key).class("doc-card-frame").attrs(place ?? {}).children(
    h.button.attr("type", "button").class("doc-card").attr("title", hint).on("click", onOpen).children(
      SequenceThumbnail(h, { key, document }),
      h.span.class("card-title-row").children(
        h.span.class("card-title").children(title),
        tag !== undefined && h.span.class("card-tag").children(tag),
      ),
    ),
    actions !== undefined && h.div.class("card-actions").children(actions),
  )
