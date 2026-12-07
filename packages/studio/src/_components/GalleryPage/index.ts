import { placeAttrs } from "@codecaine-ai/design-system/place"
import type { Html } from "@effect/ui/html"

import type { StudioDraft } from "../../shared/draft-store"
import { STUDIO_FIXTURES, type FixtureKey } from "../../shared/fixtures"
import "./styles.css"
import { CardAction } from "./_components/CardAction"
import { DocCard } from "./_components/DocCard"

export type GalleryPageProps<M> = {
  /** The stored drafts, newest first (App reads them for the nav too). */
  drafts: ReadonlyArray<StudioDraft>
  /** Copies an example into a new draft and opens it. */
  onOpenExample: (key: FixtureKey) => M
  onOpenDraft: (draftId: string) => M
  onRenameDraft: (draftId: string) => M
  onDeleteDraft: (draftId: string) => M
}

export const GalleryPage = <M>(h: Html.H<M>, { drafts, onOpenExample, onOpenDraft, onRenameDraft, onDeleteDraft }: GalleryPageProps<M>) =>
  h.div.class("gallery").children(
    h.section.class("gallery-section").attr("aria-label", "Examples").children(
      h.h2.class("micro-label").children("Examples"),
      h.div.class("card-grid").children(
        STUDIO_FIXTURES.map((fixture) =>
          DocCard(h, {
            key: `example:${fixture.key}`,
            title: fixture.label,
            document: fixture.document,
            hint: `Open a new draft seeded from ${fixture.label}`,
            tag: "Example",
            onOpen: onOpenExample(fixture.key),
          })
        ),
      ),
    ),
    h.section.class("gallery-section").attr("aria-label", "Your drafts").children(
      h.h2.class("micro-label").children("Your drafts"),
      drafts.length === 0
        ? h.p.class("empty-note").children("No drafts yet. Open an example or create a new sequence.")
        : h.div.class("card-grid").children(
          drafts.map((draft) =>
            DocCard(h, {
              key: `draft:${draft.id}`,
              title: draft.title,
              document: draft.document,
              onOpen: onOpenDraft(draft.id),
              place: placeAttrs("sequence", draft.id, "group"),
              actions: [
                CardAction(h, { label: "Rename", ariaLabel: `Rename ${draft.title}`, danger: false, onActivate: onRenameDraft(draft.id) }).key("rename"),
                CardAction(h, { label: "Delete", ariaLabel: `Delete ${draft.title}`, danger: true, onActivate: onDeleteDraft(draft.id) }).key("delete"),
              ],
            })
          ),
        ),
    ),
  )
