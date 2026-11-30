import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { listDrafts } from "../src/shared/draft-store";
import { App } from "../src/App";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function withFullStorage(action: () => void) {
  const original = Object.getOwnPropertyDescriptor(window, "localStorage");
  const storage = window.localStorage;
  const fullStorage = {
    getItem: (key: string) => storage.getItem(key),
    setItem() { throw new DOMException("Storage is full", "QuotaExceededError"); },
  };
  Object.defineProperty(window, "localStorage", { configurable: true, value: fullStorage });
  try {
    action();
  } finally {
    if (original) Object.defineProperty(window, "localStorage", original);
    else Reflect.deleteProperty(window, "localStorage");
  }
}

test("a quota failure does not announce an unsaved edit as Saved", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const before = listDrafts();
  expect(before).toHaveLength(1);
  withFullStorage(() => {
    const slider = screen.getByRole("slider", { name: /Corner radius/ });
    fireEvent.change(slider, { target: { value: "12" } });
    expect(screen.getByRole("slider", { name: /Corner radius\s*12px/ })).toBeTruthy();
    expect(listDrafts()).toEqual(before);
    expect(screen.queryByText("Saved")?.textContent ?? null).toBeNull();
  });
});

test("a refused draft stays in the gallery and can be retried", () => {
  render(<App />);
  const create = () => fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));

  withFullStorage(() => {
    create();
    expect(screen.queryByRole("region", { name: "Examples" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toMatch(/try again/i);
    expect(listDrafts()).toHaveLength(0);
  });

  create();
  expect(screen.getByRole("textbox", { name: "Draft title" })).toBeTruthy();
  expect(listDrafts()).toHaveLength(1);
  expect(screen.queryByRole("alert")).toBeNull();
});
