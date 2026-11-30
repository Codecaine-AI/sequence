import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { listDrafts } from "../src/shared/draft-store";
import { App } from "../src/App";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("a quota failure does not announce an unsaved edit as Saved", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const before = listDrafts();
  expect(before).toHaveLength(1);
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");
  const storage = window.localStorage;
  const fullStorage = {
    getItem: (key: string) => storage.getItem(key),
    setItem() { throw new DOMException("Storage is full", "QuotaExceededError"); },
  };
  Object.defineProperty(window, "localStorage", { configurable: true, value: fullStorage });
  try {
    const slider = screen.getByRole("slider", { name: /Corner radius/ });
    fireEvent.change(slider, { target: { value: "12" } });
    expect(screen.getByRole("slider", { name: /Corner radius\s*12px/ })).toBeTruthy();
    expect(listDrafts()).toEqual(before);
    expect(screen.queryByText("Saved")?.textContent ?? null).toBeNull();
  } finally {
    if (original) Object.defineProperty(window, "localStorage", original);
    else Reflect.deleteProperty(window, "localStorage");
  }
});
