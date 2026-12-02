import { SequenceDiagram, type SequenceDocument } from "@codecaine-ai/sequence"
import type { Html } from "@effect/ui/html"
import "./styles.css"

export type EditorPreviewProps = {
  document: SequenceDocument
  /** The program has errors: the preview shows the last valid document. */
  stale: boolean
}

/** The live diagram on a dotted canvas, scrolling on its own. */
export const EditorPreview = <M>(h: Html.H<M>, { document, stale }: EditorPreviewProps) =>
  h.section.class("editor-preview").attr("aria-label", "Preview").children(
    stale && h.span.class("stale-pill").children("Showing last valid program"),
    // Focusable, so a keyboard can scroll a diagram wider than the pane.
    h.div.class("editor-preview-scroll").attr("tabindex", "0").attr("role", "group").attr("aria-label", "Diagram").children(
      h.div.class("editor-preview-content").children(
        h.div.class("diagram-card").children(SequenceDiagram(h, { key: "preview", props: { document } })),
      ),
    ),
  )
