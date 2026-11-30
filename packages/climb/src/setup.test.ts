import { expect, test } from "bun:test";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runSetup } from "./setup.ts";

test("reusing a run removes the render of a retired brief", async () => {
  const root = await mkdtemp(join(tmpdir(), "climb-setup-"));
  const runDir = join(root, "run");
  for (const slug of ["first", "second"]) {
    await mkdir(join(root, slug, slug), { recursive: true });
    await writeFile(join(root, slug, slug, "brief.md"), slug);
  }

  const note = join(runDir, "notes", "diagram.png");
  await mkdir(join(runDir, "notes"), { recursive: true });
  await writeFile(note, "unrelated");
  await runSetup({ briefsDir: join(root, "first"), runDir });
  const oldRender = join(runDir, "first", "diagram.png");
  const oldNote = join(runDir, "first", "notes.md");
  await writeFile(oldNote, "keep");
  await writeFile(oldRender, "synthetic render");
  await runSetup({ briefsDir: join(root, "second"), runDir });
  expect(await Bun.file(oldNote).text()).toBe("keep");
  expect(await Bun.file(note).text()).toBe("unrelated");
  expect(await Bun.file(oldRender).exists()).toBe(false);
});
