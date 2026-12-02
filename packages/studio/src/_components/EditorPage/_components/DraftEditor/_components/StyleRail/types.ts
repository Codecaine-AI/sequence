import type { SequenceStylePatch } from "@codecaine-ai/sequence";
import { Schema } from "effect"

export type PatchSequenceStyle = (patch: SequenceStylePatch) => void;

export const RailTab = Schema.Literals(["colors", "layout"])
export type RailTab = typeof RailTab.Type
