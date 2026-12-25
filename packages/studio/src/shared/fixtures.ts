import {
  combinedFragments,
  loginFlow,
  minimal,
  type SequenceDocument,
} from "@codecaine-ai/sequence";
import type { StudioDraft } from "./draft-store";
import { Schema } from "effect"

export const FixtureKey = Schema.Literals(["login-flow", "combined-fragments", "minimal"])
export type FixtureKey = typeof FixtureKey.Type

export type StudioFixture = {
  key: FixtureKey;
  label: string;
  document: SequenceDocument;
};

export const MINIMAL_FIXTURE: StudioFixture = {
  key: "minimal",
  label: "Minimal",
  document: minimal,
};

/** Pristine engine examples: opening one always seeds a new draft copy. */
export const STUDIO_FIXTURES: StudioFixture[] = [
  { key: "login-flow", label: "Login flow", document: loginFlow },
  {
    key: "combined-fragments",
    label: "Combined fragments",
    document: combinedFragments,
  },
  MINIMAL_FIXTURE,
];

/** Lowest unused `draft-N` id, matching the store's historical id scheme. */
export function nextDraftId(drafts: ReadonlyArray<StudioDraft>): string {
  const used = new Set(
    drafts
      .map((draft) => draft.id.match(/^draft-(\d+)$/)?.[1])
      .filter((value): value is string => Boolean(value))
      .map(Number),
  );
  let number = 1;
  while (used.has(number)) number += 1;
  return `draft-${number}`;
}
