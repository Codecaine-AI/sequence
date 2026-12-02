import { describe, expect, test } from "bun:test"
import { minimal, serializeSequenceProgram } from "@codecaine-ai/sequence"
import { Component } from "@effect/ui"
import { HtmlCommand } from "@effect/ui/html"
import { Story } from "@effect/ui/testing"
import { Effect, type Scope } from "effect"

import {
  AppMessage,
  AppNoDeps,
  CreateDraft,
  ReadDrafts,
  SaveDraft,
  StorePreference,
  WaitBeforeHidingNotice,
  WaitBeforeParse,
} from "./App.ts"
import type { StudioDraft } from "./shared/draft-store"

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) => Effect.runPromise(Effect.scoped(effect))

const props = {
  initialDrafts: [],
  initialTheme: "light" as const,
  initialStyleOpen: true,
  initialSidebarCollapsed: false,
  initialSectionsOpen: {},
  shortcut: "Ctrl+\\",
}

const draft: StudioDraft = {
  id: "draft-1",
  generation: "g1",
  title: "Untitled sequence",
  updatedAt: "2026-12-02T00:00:00.000Z",
  document: { ...minimal, id: "draft-1" },
}

/** A story with the new draft open in the editor. */
const opened = Effect.gen(function*() {
  const s = yield* Story.make(AppNoDeps, props)
  s.send(AppMessage.ClickedNewSequence()).expectExact(CreateDraft)
  s.resolve(CreateDraft, AppMessage.SucceededCreateDraft({ draft, drafts: [draft] }))
  return s
})

describe("App", () => {
  test("story: New sequence creates a draft and opens it in the editor", () =>
    run(Effect.gen(function*() {
      const s = yield* opened
      expect(s.model.route).toEqual({ _tag: "Editor", draft: { id: "draft-1", generation: "g1" } })
      expect(s.model.editor?.program).toBe(serializeSequenceProgram(draft.document))
      expect(s.model.editor?.parseState).toBe("valid")
    })))

  test("story: a typed program waits for quiet, then saves and shows Saved", () =>
    run(Effect.gen(function*() {
      const s = yield* opened
      const program = serializeSequenceProgram({ ...draft.document, title: "Checkout" })
      s.send(AppMessage.UpdatedProgram({ program })).expectExact(WaitBeforeParse)
      expect(s.model.editor?.parseState).toBe("pending")
      s.resolve(WaitBeforeParse, AppMessage.CompletedWaitBeforeParse()).expectExact(SaveDraft)
      expect(s.model.editor?.parseState).toBe("valid")
      expect(s.model.editor?.doc.title).toBe("Checkout")
      s.resolve(SaveDraft, AppMessage.SucceededSaveDraft({ draftId: "draft-1", snapshot: JSON.stringify(s.model.editor?.doc), leaving: false, drafts: [draft] }))
        .expectExact(WaitBeforeHidingNotice)
      expect(s.model.notice).toBe("saved")
      s.resolve(WaitBeforeHidingNotice, AppMessage.CompletedWaitBeforeHidingNotice())
      expect(s.model.notice).toBe("idle")
    })))

  test("story: leaving with a pending program saves it as the editor's last save", () =>
    run(Effect.gen(function*() {
      const s = yield* opened
      const program = serializeSequenceProgram({ ...draft.document, title: "Leaving" })
      s.send(AppMessage.UpdatedProgram({ program })).keepPending(WaitBeforeParse)
      s.send(AppMessage.ClickedNavRow({ href: "/" })).expectHas(SaveDraft).expectHas(ReadDrafts)
      const save = s.pending.find((entry) => entry.command.name === "studio/SaveDraft")
      expect((save?.command.args as { readonly leaving: boolean }).leaving).toBe(true)
      expect(s.model.route._tag).toBe("Gallery")
      expect(s.model.editor).toBeNull()
      s.resolve(SaveDraft, AppMessage.FailedSaveDraft({ leaving: true }))
      s.resolve(ReadDrafts, AppMessage.CompletedReadDrafts({ drafts: [draft] }))
      s.resolve(WaitBeforeParse, AppMessage.CompletedWaitBeforeParse())
    })))

  test("story: closing the inspector stores the choice and returns focus to the Style toggle", () =>
    run(Effect.gen(function*() {
      const s = yield* opened
      s.send(AppMessage.PressedInspectorEscape()).expectHas(StorePreference).expectHas(HtmlCommand.Focus)
      expect(s.model.styleOpen).toBe(false)
      s.resolve(StorePreference, Component.noop)
      s.resolve(HtmlCommand.Focus, { found: true })
    })))

  test("story: the sidebar shortcut toggles once per press, not on key repeat", () =>
    run(Effect.gen(function*() {
      const s = yield* Story.make(AppNoDeps, props)
      expect(s.subscriptions).toContain("draft-changes")
      s.send(AppMessage.PressedSidebarShortcut({ repeat: true }))
      expect(s.model.sidebarCollapsed).toBe(false)
      s.send(AppMessage.PressedSidebarShortcut({ repeat: false })).expectExact(StorePreference)
      expect(s.model.sidebarCollapsed).toBe(true)
      s.resolve(StorePreference, Component.noop)
    })))
})
