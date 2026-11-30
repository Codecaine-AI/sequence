import { afterEach, expect, test } from "bun:test";
import { serializeSequenceProgram } from "@codecaine-ai/sequence";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { App } from "../src/App";
import { listDrafts } from "../src/shared/draft-store";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

test("leaving Studio immediately after a valid text edit saves it to the draft", () => {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: /New sequence/ }));

  const [draft] = listDrafts();
  const title = "Checkout sequence";
  const program = serializeSequenceProgram({ ...draft.document, title });
  fireEvent.change(screen.getByRole("textbox", { name: "Sequence program" }), {
    target: { value: program },
  });
  fireEvent.click(screen.getByRole("button", { name: "Gallery" }));

  expect(screen.queryByRole("textbox", { name: "Sequence program" })).toBeNull();
  const savedDraft = listDrafts().find(({ id }) => id === draft.id);
  if (!savedDraft) throw new Error("The draft disappeared after leaving Studio");
  expect(serializeSequenceProgram(savedDraft.document)).toBe(program);
});
