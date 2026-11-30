import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { App } from "../src/App";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("the inherited dash length matches the painted lifeline", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const diagram = screen.getByRole("group", { name: "Diagram" });
  const line = diagram.querySelector('line[data-participant-id="p2"]');
  const pattern = line?.getAttribute("stroke-dasharray");
  if (!pattern) throw new Error("Missing dashed lifeline");
  const [dash] = pattern.trim().split(/[\s,]+/);
  const row = screen.getByRole("slider", { name: /Dash/ }).closest("label");
  if (!row) throw new Error("Missing Dash label");
  expect(within(row).getByText(`${dash}px`)).toBeTruthy();
});
