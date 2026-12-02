import { afterEach, expect, test } from "bun:test"
import { fireEvent, screen, waitFor } from "@testing-library/dom"

import { listDrafts } from "../src/shared/draft-store"
import { mountApp, unmountApps } from "./mount-app"

afterEach(unmountApps)

/** Runs `action` while every localStorage write throws QuotaExceededError. */
async function withFullStorage(action: () => Promise<void>): Promise<void> {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage")
  const storage = window.localStorage
  const fullStorage = {
    getItem: (key: string) => storage.getItem(key),
    get length() {
      return storage.length
    },
    key: (index: number) => storage.key(index),
    setItem() {
      throw new DOMException("Storage is full", "QuotaExceededError")
    },
  }
  Object.defineProperty(window, "localStorage", { configurable: true, value: fullStorage })
  try {
    await action()
  } finally {
    if (original) Object.defineProperty(window, "localStorage", original)
    else Reflect.deleteProperty(window, "localStorage")
  }
}

test("a quota failure does not announce an unsaved edit as Saved", async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  await screen.findByRole("textbox", { name: "Draft title" })
  const before = listDrafts()
  expect(before).toHaveLength(1)
  await withFullStorage(async () => {
    fireEvent.input(screen.getByRole("slider", { name: /Corner radius/ }), { target: { value: "12" } })
    await screen.findByRole("slider", { name: /Corner radius\s*12px/ })
    // Long enough for the save to run and fail.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(listDrafts()).toEqual(before)
    expect(screen.queryByText("Saved")).toBeNull()
  })
})

test("an edit shows Saved after it lands in the store", async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  await screen.findByRole("textbox", { name: "Draft title" })
  fireEvent.input(screen.getByRole("slider", { name: /Corner radius/ }), { target: { value: "12" } })
  await screen.findByText("Saved")
  expect(listDrafts()[0]?.document.style.participant?.cornerRadius).toBe(12)
})

test("a refused draft stays in the gallery and can be retried", async () => {
  await mountApp()
  const create = () => fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))

  await withFullStorage(async () => {
    create()
    const alert = await screen.findByRole("alert")
    expect(alert.textContent).toMatch(/try again/i)
    expect(screen.queryByRole("region", { name: "Examples" })).toBeTruthy()
    expect(listDrafts()).toHaveLength(0)
  })

  create()
  await screen.findByRole("textbox", { name: "Draft title" })
  expect(listDrafts()).toHaveLength(1)
  expect(screen.queryByRole("alert")).toBeNull()
})
