import { expect, test } from "bun:test";
import { link, mkdir, mkdtemp, readFile, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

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

test("setup replaces an old round.json that links to a brief, and never writes through it", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  await briefsFolder(join(root, "briefs"));
  await mkdir(join(root, "run"));
  await link(join(root, "briefs/a/brief.md"), join(root, "run/round.json"));
  await runSetup({ briefsDir: join(root, "briefs"), runDir: join(root, "run") });
  expect(await readFile(join(root, "briefs/a/brief.md"), "utf8")).toBe("Draw it.\n");
  expect(JSON.parse(await readFile(join(root, "run/round.json"), "utf8"))).toMatchObject({ version: 1 });
});

test("setup keeps a folder named round.json, and stops before it clears anything", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  await briefsFolder(join(root, "briefs"));
  await mkdir(join(root, "run/round.json"), { recursive: true });
  await mkdir(join(root, "run/project"));
  await writeFile(join(root, "run/round.json/notes.md"), "Keep.\n");
  await writeFile(join(root, "run/project/old.md"), "Old.\n");
  await expect(runSetup({ briefsDir: join(root, "briefs"), runDir: join(root, "run") })).rejects.toThrow();
  expect(await readFile(join(root, "run/round.json/notes.md"), "utf8")).toBe("Keep.\n");
  expect(await readFile(join(root, "run/project/old.md"), "utf8")).toBe("Old.\n");
});

test.each([
  ["a symlink to the run folder", async (root: string) => {
    await briefsFolder(join(root, "run"));
    await symlink(join(root, "run"), join(root, "link"));
    return { briefsDir: join(root, "link"), source: "run/a/brief.md" };
  }],
  ["a symlink into the scratch project", async (root: string) => {
    await briefsFolder(join(root, "run/project/briefs"));
    await symlink(join(root, "run/project/briefs"), join(root, "link"));
    return { briefsDir: join(root, "link"), source: "run/project/briefs/a/brief.md" };
  }],
  ["a relative path to the run folder", async (root: string) => {
    await briefsFolder(join(root, "run"));
    return { briefsDir: relative(process.cwd(), join(root, "run")), source: "run/a/brief.md" };
  }],
  ["a relative path through a symlink", async (root: string) => {
    await briefsFolder(join(root, "run/project/briefs"));
    await symlink(join(root, "run"), join(root, "link"));
    return { briefsDir: relative(process.cwd(), join(root, "link/project/briefs")), source: "run/project/briefs/a/brief.md" };
  }],
])("setup stops before it removes anything when --briefs is %s", async (_, arrange) => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  const { briefsDir, source } = await arrange(root);
  const old = ["round.json", "project/old.md", "draw/old.md"].map((file) => join(root, "run", file));
  await mkdir(join(root, "run/project"), { recursive: true });
  await mkdir(join(root, "run/draw"));
  for (const file of old) await writeFile(file, "Old.\n");
  for (const runDir of [join(root, "run"), relative(process.cwd(), join(root, "run"))]) {
    await expect(runSetup({ briefsDir, runDir })).rejects.toThrow(/would delete/);
    expect(await readFile(join(root, source), "utf8")).toBe("Draw it.\n");
    for (const file of old) expect(await readFile(file, "utf8")).toBe("Old.\n");
  }
});
