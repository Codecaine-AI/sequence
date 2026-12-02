import type { SequenceDocument } from "@codecaine-ai/sequence";

/**
 * Studio persistence is deliberately local-only. Each entry contains a full
 * sequence document and is keyed by that document's stable id.
 */
const STORAGE_KEY = "sequence-studio-drafts";

// TODO(port:S-STRUCT) StudioDraft stays a TypeScript type: it uses the imported type SequenceDocument.
export type StudioDraft = {
  id: string;
  /** Absent on drafts created before Studio tracked reuse of draft IDs. */
  generation?: string;
  title: string;
  updatedAt: string;
  document: SequenceDocument;
};

// TODO(port:S-ALIAS) DraftMap stays a TypeScript type: it uses StudioDraft, which stays a TypeScript type.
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

function isStoredDraft(value: unknown): value is StudioDraft {
  if (!value || typeof value !== "object") return false;

  const candidate = value as Partial<StudioDraft>;
  return (
    typeof candidate.id === "string" &&
    (candidate.generation === undefined || typeof candidate.generation === "string") &&
    typeof candidate.title === "string" &&
    typeof candidate.updatedAt === "string" &&
    !!candidate.document &&
    typeof candidate.document === "object"
  );
}

function readDrafts(): DraftMap {
  if (typeof window === "undefined") return {};

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};

    const parsed: unknown = JSON.parse(raw);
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

export function observeDrafts(refresh: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea === window.localStorage && (event.key === STORAGE_KEY || event.key === null)) {
      refresh();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

function writeDrafts(drafts: DraftMap): boolean {
  if (typeof window === "undefined") return false;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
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

// TODO(port:S-ALIAS) DraftIdentity stays a TypeScript type: it uses the generic type `Pick<StudioDraft, "id" | "generation">`.
type DraftIdentity = Pick<StudioDraft, "id" | "generation">;

function updateDraft(identity: DraftIdentity, patch: Partial<Pick<StudioDraft, "title" | "document">>): boolean {
  const drafts = readDrafts();
  const existing = drafts[identity.id];
  if (!existing || existing.generation !== identity.generation) return false;
  drafts[identity.id] = { ...existing, ...patch, updatedAt: new Date().toISOString() };
  return writeDrafts(drafts);
}

export function renameDraft(draft: StudioDraft, title: string): boolean {
  return updateDraft(draft, { title });
}

export function saveDraft(draft: StudioDraft, document: SequenceDocument): boolean {
  return updateDraft(draft, { document });
}

export function deleteDraft(identity: DraftIdentity): void {
  const drafts = readDrafts();
  const existing = drafts[identity.id];
  if (!existing || existing.generation !== identity.generation) return;
  delete drafts[identity.id];
  writeDrafts(drafts);
}
