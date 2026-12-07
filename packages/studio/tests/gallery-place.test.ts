import { afterEach, expect, test } from "bun:test"
import { checkPlaceIds } from "@codecaine-ai/design-system/place"
import { minimal } from "@codecaine-ai/sequence"
import { screen } from "@testing-library/dom"

import { createDraft } from "../src/shared/draft-store"
import { mountApp, unmountApps } from "./mount-app"

afterEach(unmountApps)

test("a draft card in the gallery names its sequence to a screen capture, and an example card names none", async () => {
  createDraft({ ...minimal, id: "seq_0042" }, "Checkout flow")
  const root = await mountApp()

  const rename = await screen.findByRole("button", { name: "Rename Checkout flow" })
  expect(rename.closest("[id]")?.id).toBe("sequence:seq_0042")
  const example = screen.getAllByText("Example")[0]!
  expect(example.closest("[id*=':']")).toBeNull()
  expect(checkPlaceIds(root)).toEqual([])
})
