import { expect, test } from "bun:test";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { lastJsonObject, runJudge } from "./judge.ts";

test("lastJsonObject takes the final object after prose and fenced JSON, even with a lone brace in a string", () => {
  const reply = 'Thinking {not json}.\n```json\n{"judge":"sol","scores":{"craft":9},"findings":[]}\n```\n';
  expect(lastJsonObject(reply)).toEqual({ judge: "sol", scores: { craft: 9 }, findings: [] });
  const loneBrace = 'Here is the score.\n{"judge":"opus","findings":[{"text":"a { with no close"}]}\nDone.';
  expect(lastJsonObject(loneBrace)).toEqual({ judge: "opus", findings: [{ text: "a { with no close" }] });
});

test("lastJsonObject returns undefined when no object parses", () => {
  expect(lastJsonObject("no json here {broken")).toBeUndefined();
});

test("lastJsonObject reads a whole-object reply whose finding text holds braces and escaped quotes", () => {
  const reply = '{"judge":"sol","findings":[{"text":"missing closing }"},{"text":"label \\"a{b\\" clips"}]}';
  expect(lastJsonObject(reply)).toEqual({ judge: "sol", findings: [{ text: "missing closing }" }, { text: 'label "a{b" clips' }] });
});

test("runJudge clears an old score for a brief that has no diagram this time", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-judge-"));
  await mkdir(join(root, "run/stale"), { recursive: true });
  await mkdir(join(root, "scores/sol"), { recursive: true });
  await writeFile(join(root, "scores/sol/stale.json"), "{}");
  const results = await runJudge({ runDir: join(root, "run"), judges: ["sol"], out: join(root, "scores"), concurrency: 1 });
  expect(results).toEqual([]);
  expect(await Bun.file(join(root, "scores/sol/stale.json")).exists()).toBe(false);
});

test("an incomplete render yields a failed job for each affected brief", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-judge-"));
  const runDir = join(root, "run");
  for (const slug of ["first", "second"]) {
    const dir = join(runDir, slug);
    await mkdir(dir, { recursive: true });
    await writeFile(join(dir, "brief.md"), slug);
    await writeFile(join(dir, "diagram.png"), "synthetic render");
  }

  const results = await runJudge({ runDir, judges: ["sol"], out: join(root, "scores"), concurrency: 1 });
  expect(results.map(({ slug, ok }) => ({ slug, ok }))).toEqual([
    { slug: "first", ok: false },
    { slug: "second", ok: false },
  ]);
});
