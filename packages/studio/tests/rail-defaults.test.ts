import { afterEach, expect, test } from "bun:test"
import { fireEvent, screen, within } from "@testing-library/dom"

import { mountApp, unmountApps } from "./mount-app"

afterEach(unmountApps)

const openNewDraft = async () => {
  await mountApp()
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }))
  await screen.findByRole("textbox", { name: "Draft title" })
  const diagram = screen.getByRole("group", { name: "Diagram" })
  // The preview's DrawSequence Mount writes the markup once the svg is in the page.
  await within(diagram).findByText("request")
  return diagram
}

test("the inherited corner radius matches the box in the preview", async () => {
  const diagram = await openNewDraft()
  const box = diagram.querySelector('[data-participant-id="p2"] rect')
  if (!box) throw new Error("Missing participant box")
  const radius = box.getAttribute("rx") ?? "0"
  const row = screen.getByRole("slider", { name: /Corner radius/ }).closest("label")
  if (!row) throw new Error("Missing Corner radius label")
  expect(within(row as HTMLElement).queryByText(`${radius}px`)).toBeTruthy()
})

test("the inherited dash length matches the painted lifeline", async () => {
  const diagram = await openNewDraft()
  const pattern = diagram.querySelector('line[data-participant-id="p2"]')?.getAttribute("stroke-dasharray")
  if (!pattern) throw new Error("Missing dashed lifeline")
  const [dash] = pattern.trim().split(/[\s,]+/)
  const row = screen.getByRole("slider", { name: /Dash/ }).closest("label")
  if (!row) throw new Error("Missing Dash label")
  expect(within(row as HTMLElement).getByText(`${dash}px`)).toBeTruthy()
})
