import type { Html } from "@effect/ui/html"
import "./styles.css"

import { EditorPreview } from "./_components/EditorPreview"
import { ProgramSidebar } from "./_components/ProgramSidebar"
import type { EditorState } from "./editor"

export type DraftEditorProps<M> = {
  editor: EditorState
  onProgramInput: (program: string) => M
  onFormat: M
}

/**
 * The editor's page body: the program pane and the live preview. The title
 * field, the save notice and the Style rail sit in the shell's topbar and
 * inspector, which App draws from the same editor state.
 */
export const DraftEditor = <M>(h: Html.H<M>, { editor, onProgramInput, onFormat }: DraftEditorProps<M>) =>
  h.div.class("editor").children(
    h.div.class("editor-body").children(
      ProgramSidebar(h, {
        program: editor.program,
        onProgramInput,
        parseState: editor.parseState,
        errors: editor.errors,
        onFormat,
      }),
      EditorPreview(h, { document: editor.doc, stale: editor.errors.length > 0 }),
    ),
  )
