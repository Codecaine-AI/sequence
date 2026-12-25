import type { SequenceDocument } from "@codecaine-ai/sequence"
import { Context, Effect, Layer, Queue, Stream } from "effect"

import { createDraft, deleteDraft, DRAFTS_STORAGE_KEY, listDrafts, renameDraft, saveDraft, type DraftIdentity, type StudioDraft } from "./draft-store"
import { writePreference } from "./prefs"

/**
 * The browser the studio runs in: the draft store and the preferences in
 * localStorage, the native prompt and confirm dialogs, and the page events the
 * app listens to. Commands and Subscriptions reach the browser only through
 * it, so a test gives them a fake.
 */
export class StudioStorage extends Context.Service<StudioStorage, {
  readonly listDrafts: Effect.Effect<ReadonlyArray<StudioDraft>>
  /** The new draft, or undefined when storage refused it. */
  readonly createDraft: (document: SequenceDocument, title: string) => Effect.Effect<StudioDraft | undefined>
  /** False when the draft is gone (another tab) or storage refused the write. */
  readonly renameDraft: (draft: DraftIdentity, title: string) => Effect.Effect<boolean>
  readonly saveDraft: (draft: DraftIdentity, document: SequenceDocument) => Effect.Effect<boolean>
  readonly deleteDraft: (draft: DraftIdentity) => Effect.Effect<void>
  readonly writePreference: (key: string, value: string) => Effect.Effect<void>
  /** The native prompt: the typed text, or null when cancelled. */
  readonly prompt: (message: string, value: string) => Effect.Effect<string | null>
  readonly confirm: (message: string) => Effect.Effect<boolean>
  /** Each change another tab made to the stored drafts. */
  readonly draftChanges: Stream.Stream<void>
  /** Each pagehide: the page is going away, so pending work must land now. */
  readonly pageHides: Stream.Stream<void>
}>()("sequence-studio/StudioStorage") {
  static readonly layer = Layer.succeed(this, {
    listDrafts: Effect.sync(() => listDrafts()),
    createDraft: (document, title) => Effect.sync(() => createDraft(document, title) ?? undefined),
    renameDraft: (draft, title) => Effect.sync(() => renameDraft(draft, title)),
    saveDraft: (draft, document) => Effect.sync(() => saveDraft(draft, document)),
    deleteDraft: (draft) => Effect.sync(() => deleteDraft(draft)),
    writePreference: (key, value) => Effect.sync(() => writePreference(key, value)),
    prompt: (message, value) => Effect.sync(() => window.prompt(message, value)),
    confirm: (message) => Effect.sync(() => window.confirm(message)),
    draftChanges: windowEvents("storage", (event) =>
      event.storageArea === window.localStorage && (event.key === DRAFTS_STORAGE_KEY || event.key === null)),
    pageHides: windowEvents("pagehide", () => true, { now: true })
  })

  static readonly layerTest = (impl: StudioStorage["Service"]) => Layer.succeed(this, impl)
}

/**
 * A window event as a Stream: one void per event that `keep` accepts, with the
 * listener removed when the Stream ends. With `now`, the fiber work an event
 * causes, up to a Command's storage write, runs inside the listener: the
 * browser may drop every task that a page queues while it goes away.
 */
function windowEvents<K extends "storage" | "pagehide">(
  type: K,
  keep: (event: WindowEventMap[K]) => boolean,
  options?: { readonly now: boolean }
): Stream.Stream<void> {
  return Stream.callback<void>((queue) =>
    Effect.acquireRelease(
      Effect.withFiber((fiber) => {
        const listener = (event: WindowEventMap[K]) => {
          if (!keep(event)) return
          Queue.offerUnsafe(queue, undefined)
          if (options?.now) fiber.currentDispatcher.flush()
        }
        window.addEventListener(type, listener)
        return Effect.succeed(listener)
      }),
      (listener) => Effect.sync(() => window.removeEventListener(type, listener))
    )
  )
}
