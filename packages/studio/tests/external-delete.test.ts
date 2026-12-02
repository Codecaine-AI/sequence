import { afterEach, expect, spyOn, test } from "bun:test"
import { serializeSequenceProgram } from "@codecaine-ai/sequence"
import { fireEvent, screen, waitFor } from "@testing-library/dom"

import { createDraft, deleteDraft, DRAFTS_STORAGE_KEY, listDrafts } from "../src/shared/draft-store"
import { mountApp, unmountApps } from "./mount-app"

afterEach(unmountApps)

const openNewDraft = async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  await screen.findByRole("textbox", { name: "Draft title" })
  const [draft] = listDrafts()
  if (!draft) throw new Error("No draft was created")
  return draft
}

test("an open draft shows the missing page when another tab deletes it", async () => {
  const draft = await openNewDraft()
  const storageArea = window.localStorage
  const oldValue = storageArea.getItem(DRAFTS_STORAGE_KEY)
  const pending = serializeSequenceProgram({ ...draft.document, title: "Pending edit" })
  fireEvent.input(screen.getByRole("textbox", { name: "Sequence program" }), { target: { value: pending } })
  deleteDraft(draft)
  expect(listDrafts()).toHaveLength(0)
  window.dispatchEvent(new StorageEvent("storage", {
    key: DRAFTS_STORAGE_KEY,
    oldValue,
    newValue: storageArea.getItem(DRAFTS_STORAGE_KEY),
    storageArea,
    url: window.location.href,
  }))

  await screen.findByText("This draft was not found.")
  // The pending edit's save goes to a draft that is gone, so nothing comes back.
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(listDrafts()).toHaveLength(0)
})

test("a stale editor cannot write to a new draft with the same ID", async () => {
  const original = await openNewDraft()
  deleteDraft(original)
  const replacement = createDraft({ ...original.document, title: "Replacement" })

  // The next edit can arrive before the browser delivers the storage event.
  fireEvent.input(screen.getByRole("slider", { name: /Corner radius/ }), { target: { value: "12" } })
  await new Promise((resolve) => setTimeout(resolve, 50))
  expect(listDrafts()).toEqual([replacement!])
})

test("confirming deletion in a stale gallery preserves the replacement draft", async () => {
  const original = await openNewDraft()
  fireEvent.click(screen.getByRole("button", { name: "Gallery" }))
  const confirm = spyOn(window, "confirm").mockImplementation(() => {
    deleteDraft(original)
    createDraft({ ...original.document, title: "Replacement" })
    return true
  })
  try {
    fireEvent.click(await screen.findByRole("button", { name: `Delete ${original.title}` }))
    await waitFor(() => expect(confirm).toHaveBeenCalled())
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(listDrafts().map((draft) => draft.document.title)).toEqual(["Replacement"])
  } finally {
    confirm.mockRestore()
  }
})
