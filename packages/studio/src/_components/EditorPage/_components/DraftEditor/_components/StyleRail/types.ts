import type { SequenceStylePatch } from "@codecaine-ai/sequence"
import { Schema } from "effect"

/** A rail control's change, as the caller's message. */
export type PatchSequenceStyle<M> = (patch: SequenceStylePatch) => M

export const RailTab = Schema.Literals(["colors", "layout"])
export type RailTab = typeof RailTab.Type

/** What a rail section needs from the rail: whether it is open, and the messages it sends. */
export type RailSections<M> = {
  /** Each section's open state by id; a section with no entry is open. */
  open: Readonly<Record<string, boolean>>
  onToggle: (id: string) => M
}
