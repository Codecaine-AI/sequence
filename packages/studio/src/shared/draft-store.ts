import { SequenceDocument } from "@codecaine-ai/sequence";
import { Option, Schema } from "effect";

/**
 * Studio persistence is deliberately local-only. Each entry contains a full
 * sequence document and is keyed by that document's stable id.
 */
export const DRAFTS_STORAGE_KEY = "sequence-studio-drafts";

export const StudioDraft = Schema.Struct({
  id: Schema.String,
  /** Absent on drafts created before Studio tracked reuse of draft IDs. */
  generation: Schema.optionalKey(Schema.String),
  title: Schema.String,
  updatedAt: Schema.String,
  document: SequenceDocument,
});
export type StudioDraft = typeof StudioDraft.Type;

type DraftMap = Record<string, StudioDraft>;

function cloneDocument(document: SequenceDocument): SequenceDocument {
  return JSON.parse(JSON.stringify(document)) as SequenceDocument;
}

function cloneDraft(draft: StudioDraft): StudioDraft {
  return {
    ...draft,
    document: cloneDocument(draft.document),
  };
}

/**
 * The stored draft shape that readDrafts keeps. localStorage is the boundary.
 * The document is checked only as an object; the editor validates it when it loads.
 */
const StoredDraft = Schema.Struct({
  id: Schema.String,
  generation: Schema.optional(Schema.String),
  title: Schema.String,
  updatedAt: Schema.String,
  document: Schema.ObjectKeyword,
});

const isStoredDraft: (value: unknown) => value is StudioDraft = Schema.is(StoredDraft) as (value: unknown) => value is StudioDraft;

/** The stored JSON text as a value, or none when it does not parse. */
const decodeStoredJson = Schema.decodeUnknownOption(Schema.fromJsonString(Schema.Unknown));

function readDrafts(): DraftMap {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return {};

    const parsed = Option.getOrUndefined(decodeStoredJson(raw));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    const drafts: DraftMap = {};
    for (const value of Object.values(parsed)) {
      if (isStoredDraft(value)) drafts[value.id] = value;
    }
    return drafts;
  } catch {
    return {};
  }
}

function writeDrafts(drafts: DraftMap): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts));
    return true;
  } catch {
    return false;
  }
}

export function listDrafts(): StudioDraft[] {
  return Object.values(readDrafts())
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(cloneDraft);
}

export function createDraft(
  document: SequenceDocument,
  title?: string,
): StudioDraft | null {
  const drafts = readDrafts();
  const draft: StudioDraft = {
    id: document.id,
    generation: Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-"),
    title: title ?? document.title ?? document.id,
    updatedAt: new Date().toISOString(),
    document: cloneDocument(document),
  };

  drafts[draft.id] = draft;
  return writeDrafts(drafts) ? cloneDraft(draft) : null;
}

export type DraftIdentity = Pick<StudioDraft, "id" | "generation">;

function updateDraft(identity: DraftIdentity, patch: Partial<Pick<StudioDraft, "title" | "document">>): boolean {
  const drafts = readDrafts();
  const existing = drafts[identity.id];
  if (!existing || existing.generation !== identity.generation) return false;
  drafts[identity.id] = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  return writeDrafts(drafts);
}

export function renameDraft(draft: DraftIdentity, title: string): boolean {
  return updateDraft(draft, { title });
}

export function saveDraft(draft: DraftIdentity, document: SequenceDocument): boolean {
  return updateDraft(draft, { document });
}

export function deleteDraft(identity: DraftIdentity): void {
  const drafts = readDrafts();
  const existing = drafts[identity.id];
  if (!existing || existing.generation !== identity.generation) return;
  delete drafts[identity.id];
  writeDrafts(drafts);
}
