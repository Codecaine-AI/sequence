import { existsSync, realpathSync } from "node:fs";
import { readdir, stat } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

/** This checkout's root: the sequence repo the climb measures. */
export const REPO_ROOT = resolve(import.meta.dir, "../../..");
export const CLIMB_ROOT = join(REPO_ROOT, "packages/climb");
/** The sequence package of THIS checkout. Climb imports it by relative path, never by package name. */
export const SEQUENCE_PACKAGE = join(REPO_ROOT, "packages/sequence");
/** Bun preload that makes the docs server load SEQUENCE_PACKAGE (see README.md). */
export const OVERLAY_PRELOAD = join(CLIMB_ROOT, "src/overlay-preload.ts");

/**
 * The docs-system checkout whose MCP server the drawer talks to.
 * CLIMB_DOCS_SYSTEM wins. Otherwise a sibling `../docs-system`, then the
 * checkout that `@codecaine-ai/docs-mcp` resolves to from this repo.
 */
export function docsSystemRoot(): string {
  const fromEnv = process.env.CLIMB_DOCS_SYSTEM;
  if (fromEnv) {
    // A named checkout that is wrong must stop the round, not fall back to another docs-system.
    if (!existsSync(join(fromEnv, "packages/docs-mcp/src/cli.ts"))) throw new Error(`CLIMB_DOCS_SYSTEM=${fromEnv} has no packages/docs-mcp/src/cli.ts.`);
    return resolve(fromEnv);
  }
  const sibling = join(REPO_ROOT, "../docs-system");
  if (existsSync(join(sibling, "packages/docs-mcp/src/cli.ts"))) return resolve(sibling);
  try {
    const manifest = realpathSync(Bun.resolveSync("@codecaine-ai/docs-mcp/package.json", REPO_ROOT));
    return resolve(dirname(manifest), "../..");
  } catch {
    throw new Error("Cannot find docs-system. Set CLIMB_DOCS_SYSTEM to its checkout.");
  }
}

export const docsMcpCli = (root = docsSystemRoot()): string => join(root, "packages/docs-mcp/src/cli.ts");

const isFile = (path: string): Promise<boolean> => stat(path).then(
  (found) => found.isFile(),
  (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return false;
    throw error;
  },
);

/** The brief slugs of a `--briefs` folder: each `<slug>/` that holds a brief.md, sorted. One that cannot be read throws. */
export async function briefFolders(briefsDir: string): Promise<string[]> {
  const entries = await readdir(briefsDir, { withFileTypes: true });
  const slugs = await Promise.all(entries.filter((entry) => entry.isDirectory()).map(async ({ name }) =>
    (await isFile(join(briefsDir, name, "brief.md"))) ? [name] : []));
  return slugs.flat().sort();
}

/** Layout of one round folder. */
export function runPaths(runDir: string) {
  const root = resolve(runDir);
  return {
    root,
    round: join(root, "round.json"),
    project: join(root, "project"),
    docs: join(root, "project/docs"),
    draw: join(root, "draw"),
    mcpConfig: join(root, "draw/mcp-config.json"),
    systemPrompt: join(root, "draw/system-prompt.md"),
    docsState: join(root, "draw/docs-state"),
    overlayLog: join(root, "draw/overlay.log"),
    brief: (slug: string) => join(root, slug),
  };
}
