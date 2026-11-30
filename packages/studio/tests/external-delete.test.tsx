import { afterEach, expect, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { deleteDraft, listDrafts } from "../src/shared/draft-store";
import { App } from "../src/App";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("an open draft shows the missing page when another tab deletes it", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  expect(screen.getByRole("textbox", { name: "Draft title" })).toBeTruthy();

  const [draft] = listDrafts();
  const key = "sequence-studio-drafts";
  const storageArea = window.localStorage;
  const oldValue = storageArea.getItem(key);
  deleteDraft(draft.id);
  expect(listDrafts()).toHaveLength(0);
  fireEvent(window, new StorageEvent("storage", {
    key, oldValue, newValue: storageArea.getItem(key), storageArea, url: window.location.href,
  }));

  expect(screen.queryByText("This draft was not found.")).toBeTruthy();
});
