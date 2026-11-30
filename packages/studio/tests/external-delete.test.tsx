import { afterEach, expect, spyOn, test } from "bun:test";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { serializeSequenceProgram } from "@codecaine-ai/sequence";
import { createDraft, deleteDraft, listDrafts } from "../src/shared/draft-store";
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
  const pending = serializeSequenceProgram({ ...draft.document, title: "Pending edit" });
  fireEvent.change(screen.getByRole("textbox", { name: "Sequence program" }), { target: { value: pending } });
  deleteDraft(draft);
  expect(listDrafts()).toHaveLength(0);
  fireEvent(window, new StorageEvent("storage", {
    key, oldValue, newValue: storageArea.getItem(key), storageArea, url: window.location.href,
  }));

  expect(screen.queryByText("This draft was not found.")).toBeTruthy();
  expect(listDrafts()).toHaveLength(0);
});

test("a stale editor cannot write to a new draft with the same ID", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const [original] = listDrafts();
  deleteDraft(original);
  const replacement = createDraft({ ...original.document, title: "Replacement" });

  // The next edit can arrive before the browser delivers the storage event.
  fireEvent.change(screen.getByRole("slider", { name: /Corner radius/ }), { target: { value: "12" } });
  expect(listDrafts()).toEqual([replacement]);
});

test("confirming deletion in a stale gallery preserves the replacement draft", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));
  const [original] = listDrafts();
  fireEvent.click(screen.getByRole("button", { name: "Gallery" }));
  const confirm = spyOn(window, "confirm").mockImplementation(() => {
    deleteDraft(original);
    createDraft({ ...original.document, title: "Replacement" });
    return true;
  });
  try {
    fireEvent.click(screen.getByRole("button", { name: `Delete ${original.title}` }));
    expect(listDrafts().map((draft) => draft.document.title)).toEqual(["Replacement"]);
  } finally {
    confirm.mockRestore();
  }
});
