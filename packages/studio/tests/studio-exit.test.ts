import { afterEach, expect, test } from "bun:test"
import { serializeSequenceProgram } from "@codecaine-ai/sequence"
import { fireEvent, screen, waitFor } from "@testing-library/dom"

import { listDrafts } from "../src/shared/draft-store"
import { mountApp, unmountApps } from "./mount-app"

afterEach(unmountApps)

test("leaving Studio immediately after a valid text edit saves it to the draft", async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  const editor = await screen.findByRole("textbox", { name: "Sequence program" })

  const [draft] = listDrafts()
  if (!draft) throw new Error("No draft was created")
  const program = serializeSequenceProgram({ ...draft.document, title: "Checkout sequence" })
  fireEvent.input(editor, { target: { value: program } })
  fireEvent.click(screen.getByRole("button", { name: "Gallery" }))

  await waitFor(() => expect(screen.queryByRole("textbox", { name: "Sequence program" })).toBeNull())
  await waitFor(() => {
    const saved = listDrafts().find(({ id }) => id === draft.id)
    expect(saved && serializeSequenceProgram(saved.document)).toBe(program)
  })
})

test("leaving with invalid pending text preserves the last saved document", async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  const editor = await screen.findByRole("textbox", { name: "Sequence program" })
  const before = listDrafts()
  fireEvent.input(editor, { target: { value: "not a sequence program" } })
  fireEvent.click(screen.getByRole("button", { name: "Gallery" }))
  await screen.findByRole("region", { name: "Examples" })
  expect(listDrafts()).toEqual(before)
})

test("closing the page right after a valid text edit saves it before the page goes away", async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  const editor = await screen.findByRole("textbox", { name: "Sequence program" })

  const [draft] = listDrafts()
  if (!draft) throw new Error("No draft was created")
  const program = serializeSequenceProgram({ ...draft.document, title: "Checkout sequence" })
  // The page-hide subscription starts on the scheduler after the editor opens.
  await new Promise((resolve) => setTimeout(resolve, 50))
  fireEvent.input(editor, { target: { value: program } })
  window.dispatchEvent(new Event("pagehide"))

  // No wait: the browser may drop every task queued after pagehide.
  expect(listDrafts().map(({ document }) => serializeSequenceProgram(document))).toEqual([program])
})
