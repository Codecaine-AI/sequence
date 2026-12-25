import { expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runSetup } from "./setup.ts";

const briefsFolder = async (at: string) => {
  await mkdir(join(at, "a"), { recursive: true });
  await writeFile(join(at, "a/brief.md"), "Draw it.\n");
};

test("setup refuses a run folder that holds the source briefs, and keeps them", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  const briefs = join(root, "briefs");
  await briefsFolder(briefs);
  await symlink(briefs, join(root, "link"));
  for (const runDir of [briefs, join(root, "link")]) {
    await expect(runSetup({ briefsDir: briefs, runDir })).rejects.toThrow(/would delete/);
    expect(await readFile(join(briefs, "a/brief.md"), "utf8")).toBe("Draw it.\n");
  }
});

test("setup refuses briefs inside the scratch folders that it clears", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  const briefs = join(root, "project/briefs");
  await briefsFolder(briefs);
  await expect(runSetup({ briefsDir: briefs, runDir: root })).rejects.toThrow(/would delete/);
  expect(await readFile(join(briefs, "a/brief.md"), "utf8")).toBe("Draw it.\n");
});

test("setup copies the briefs of another folder into the run folder", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  await briefsFolder(join(root, "briefs"));
  const input = { briefsDir: join(root, "briefs"), runDir: join(root, "run") };
  await runSetup(input);
  // A second round clears the first one's copy, never the source.
  const round = await runSetup(input);
  expect(round.briefs.map(({ slug }) => slug)).toEqual(["a"]);
  expect(await readFile(join(root, "briefs/a/brief.md"), "utf8")).toBe("Draw it.\n");
  expect(await readFile(join(root, "run/a/brief.md"), "utf8")).toBe("Draw it.\n");
});

test("setup refuses a brief that links to a file it clears", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  await mkdir(join(root, "briefs/a"), { recursive: true });
  await mkdir(join(root, "run"));
  await writeFile(join(root, "run/project"), "Draw it.\n");
  await symlink(join(root, "run/project"), join(root, "briefs/a/brief.md"));
  await expect(runSetup({ briefsDir: join(root, "briefs"), runDir: join(root, "run") })).rejects.toThrow(/would delete/);
  expect(await readFile(join(root, "run/project"), "utf8")).toBe("Draw it.\n");
});

test("setup copies a brief that it reaches through a link in a cleared folder", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  await briefsFolder(join(root, "briefs"));
  await mkdir(join(root, "run/draw"), { recursive: true });
  await writeFile(join(root, "source.md"), "Linked.\n");
  await symlink(join(root, "source.md"), join(root, "run/draw/pointer"));
  await rm(join(root, "briefs/a/brief.md"));
  await symlink(join(root, "run/draw/pointer"), join(root, "briefs/a/brief.md"));
  await runSetup({ briefsDir: join(root, "briefs"), runDir: join(root, "run") });
  expect(await readFile(join(root, "run/a/brief.md"), "utf8")).toBe("Linked.\n");
  expect(await readFile(join(root, "source.md"), "utf8")).toBe("Linked.\n");
});
