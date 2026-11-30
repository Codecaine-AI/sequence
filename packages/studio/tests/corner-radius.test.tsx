import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { App } from "../src/App";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("the inherited corner radius matches the box in the preview", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const diagram = screen.getByRole("group", { name: "Diagram" });
  const box = diagram.querySelector('[data-participant-id="p2"] rect');
  if (!box) throw new Error("Missing participant box");
  const radius = box.getAttribute("rx") ?? "0";
  const row = screen.getByRole("slider", { name: /Corner radius/ }).closest("label");
  if (!row) throw new Error("Missing Corner radius label");
  expect(within(row).queryByText(`${radius}px`)).toBeTruthy();
});
