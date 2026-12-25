import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";

import { WRITING_GUIDE } from "../../sequence/src/language/index.ts";
import { briefFolders, REPO_ROOT, runPaths } from "./paths.ts";
import { writeRound, type Round, type RoundBrief } from "./round.ts";

/** A brief slug doubles as a docs folder name and a sidecar file name. */
const SLUG = /^[a-z0-9][a-z0-9-]*$/;

async function git(args: string[]): Promise<string> {
  const proc = Bun.spawn(["git", "-C", REPO_ROOT, ...args], { stdout: "pipe", stderr: "pipe" });
  const text = await new Response(proc.stdout).text();
  if ((await proc.exited) !== 0) throw new Error(`git ${args.join(" ")} failed: ${await new Response(proc.stderr).text()}`);
  return text.trim();
}

/** The empty sidecar a drawer starts from. */
export const emptySequence = (id: string) => ({ version: 1, id, participants: [], items: [], style: {} });

/** One docs page whose only content is the brief's sequence block. */
function pageDocument({ slug, blockId, src }: { slug: string; blockId: string; src: string }) {
  const root = `b-${slug}-root`;
  return {
    schemaVersion: 1,
    id: slug,
    title: slug,
    root,
    blocks: {
      [root]: { id: root, type: "paragraph", props: {}, children: [blockId] },
      [blockId]: { id: blockId, type: "sequence", props: { src }, children: [] },
    },
  };
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/** Throws when clearing the run folder would delete a source brief, also when a symlink leads there. */
async function refuseClearedBriefs({ briefsRoot, briefs, runRoot, cleared }: { briefsRoot: string; briefs: readonly string[]; runRoot: string; cleared: readonly string[] }): Promise<void> {
  const realRoot = await realpath(runRoot).catch(() => undefined);
  if (realRoot === undefined) return;
  // rm deletes a link, not what it points to, so only the run folder itself is resolved.
  const targets = cleared.map((folder) => join(realRoot, relative(runRoot, folder)));
  for (const slug of briefs) {
    const source = join(briefsRoot, slug, "brief.md");
    for (const path of [join(await realpath(join(briefsRoot, slug)), "brief.md"), await realpath(source)]) {
      if (targets.some((target) => path === target || path.startsWith(target + sep))) throw new Error(`Setup would delete ${source}: --run ${runRoot} clears that folder. Use another --run folder.`);
    }
  }
}

export async function runSetup({ briefsDir, runDir }: { briefsDir: string; runDir: string }): Promise<Round> {
  const briefsRoot = resolve(briefsDir);
  const paths = runPaths(runDir);
  const briefs = await briefFolders(briefsRoot);
  for (const slug of briefs) if (!SLUG.test(slug)) throw new Error(`Brief folder ${slug} must match ${SLUG}`);
  if (briefs.length === 0) throw new Error(`No <slug>/brief.md folders in ${briefsRoot}`);

  const cleared = [paths.project, paths.draw, ...briefs.map(paths.brief)];
  await refuseClearedBriefs({ briefsRoot, briefs, runRoot: paths.root, cleared });
  // Read first: the way to a brief can lead through a link in a folder that is cleared.
  const texts = new Map(await Promise.all(briefs.map(async (slug) => [slug, await readFile(join(briefsRoot, slug, "brief.md"))] as const)));

  // A round starts from a clean scratch project; transcripts and renders of an older round go with it.
  for (const folder of cleared) await rm(folder, { recursive: true, force: true });
  await mkdir(paths.docs, { recursive: true });
  await writeFile(join(paths.project, "codecaine.docs.json"), json({ name: "Climb scratch", kind: "scratch", docsRoot: "docs", products: ["docs"] }));

  const entries: RoundBrief[] = [];
  for (const slug of briefs) {
    const blockId = `b-${slug}-sequence`;
    const src = `./assets/sequences/${slug}.sequence.json`;
    const bundle = join(paths.docs, slug);
    const sidecar = join(bundle, "assets/sequences", `${slug}.sequence.json`);
    await mkdir(join(bundle, "assets/sequences"), { recursive: true });
    await writeFile(join(bundle, "doc.json"), json(pageDocument({ slug, blockId, src })));
    await writeFile(sidecar, json(emptySequence(slug)));
    await mkdir(paths.brief(slug), { recursive: true });
    await writeFile(join(paths.brief(slug), "brief.md"), texts.get(slug)!);
    entries.push({ slug, page: slug, blockId, src, sidecar: relative(paths.root, sidecar) });
  }

  const round: Round = {
    version: 1,
    createdAt: new Date().toISOString(),
    briefsDir: briefsRoot,
    repo: { commit: await git(["rev-parse", "HEAD"]), dirty: (await git(["status", "--porcelain"])).length > 0 },
    writingGuide: { sha256: createHash("sha256").update(WRITING_GUIDE).digest("hex") },
    briefs: entries,
  };
  await writeRound(paths.root, round);
  return round;
}
