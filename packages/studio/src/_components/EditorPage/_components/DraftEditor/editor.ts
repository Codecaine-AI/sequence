import {
  applySequenceOperations,
  parseSequenceProgram,
  SequenceDocument,
  serializeSequenceProgram,
  type SequenceStylePatch,
} from "@codecaine-ai/sequence"
import { Schema } from "effect"

import type { StudioDraft } from "../../../../shared/draft-store"
import { cloneSequenceDocument } from "../../../../shared/fixtures"
import { ParseState, ProgramError } from "./types"
import { errorsFromOperation } from "./utils"

/** Which stored draft the editor writes to: a reused id with a new generation is another draft. */
export const DraftRef = Schema.Struct({
  id: Schema.String,
  generation: Schema.optionalKey(Schema.String),
})
export type DraftRef = typeof DraftRef.Type

/**
 * One open draft's editor. The program text and its parse, the document the
 * preview shows (the last valid one while the program has errors), the
 * snapshot last saved, and the title field with the title last saved.
 */
export const EditorState = Schema.Struct({
  draft: DraftRef,
  doc: SequenceDocument,
  savedSnapshot: Schema.String,
  program: Schema.String,
  errors: Schema.Array(ProgramError),
  parseState: ParseState,
  title: Schema.String,
  savedTitle: Schema.String,
})
export type EditorState = typeof EditorState.Type

export function openEditor(draft: StudioDraft): EditorState {
  return {
    draft: draft.generation === undefined ? { id: draft.id } : { id: draft.id, generation: draft.generation },
    doc: cloneSequenceDocument(draft.document),
    savedSnapshot: JSON.stringify(draft.document),
    program: serializeSequenceProgram(draft.document),
    errors: [],
    parseState: "valid",
    title: draft.title,
    savedTitle: draft.title,
  }
}

/** The program as typed: its verdict waits for the typing to stop. */
export function typedProgram(editor: EditorState, program: string): EditorState {
  return { ...editor, program, parseState: "pending" }
}

/**
 * The verdict on the program. A valid program becomes the document; one with
 * errors keeps the last valid document and lists the errors.
 */
export function parseProgram(editor: EditorState): EditorState {
  const parsed = parseSequenceProgram(editor.program)
  if (!parsed.ok) return { ...editor, errors: parsed.errors, parseState: "error" }
  const applied = applySequenceOperations(editor.doc, [{ type: "setProgram", program: editor.program }])
  if (!applied.ok) return { ...editor, errors: errorsFromOperation(applied.errors), parseState: "error" }
  return { ...editor, doc: applied.document, errors: [], parseState: "valid" }
}

/** Format: the program in its canonical form, which then parses as typed text does. Errors stay as they are. */
export function formatProgram(editor: EditorState): EditorState {
  const parsed = parseSequenceProgram(editor.program)
  if (!parsed.ok) return { ...editor, errors: parsed.errors, parseState: "error" }
  return { ...editor, errors: [], program: serializeSequenceProgram(parsed.document), parseState: "pending" }
}

/**
 * A style change goes through setStyle only, so it never rewrites the program
 * text. setStyle merges one level deep: a rail row patches one field, and a
 * section's reset sends nulls to clear its fields.
 */
export function patchStyle(editor: EditorState, style: SequenceStylePatch): EditorState {
  const applied = applySequenceOperations(editor.doc, [{ type: "setStyle", style }])
  return applied.ok ? { ...editor, doc: applied.document } : editor
}

/** The document to save, or undefined when the store already holds it. */
export function unsaved(editor: EditorState): SequenceDocument | undefined {
  return JSON.stringify(editor.doc) === editor.savedSnapshot ? undefined : editor.doc
}

/**
 * The title to store when the field is committed (blur, or Enter), or
 * undefined when the field goes back to the saved title: an empty title, or
 * the saved one.
 */
export function committedTitle(editor: EditorState): string | undefined {
  const trimmed = editor.title.trim()
  return trimmed === "" || trimmed === editor.savedTitle ? undefined : trimmed
}
