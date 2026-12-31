import { readFile, stat } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import ignore, { type Ignore } from "ignore";
import { trackedFiles } from "./tracked-files";

interface Rules {
  /** Folder the rules belong to, from the top of the repo. Empty for the top, else ending in "/". */
  base: string;
  rules: Ignore;
}

async function rulesFrom(file: string, base: string): Promise<Rules[]> {
  const text = await readFile(file, "utf8").catch(() => null);
  return text === null ? [] : [{ base, rules: ignore().add(text) }];
}

/** The folder with .git in it: the one that was picked, or one above it. */
async function findRepoTop(folder: string): Promise<string | null> {
  for (let at = folder; ; at = dirname(at)) {
    if (await stat(join(at, ".git")).catch(() => null)) return at;
    if (dirname(at) === at) return null;
  }
}

const toRepoPath = (path: string) => path.split(sep).join("/");

/** Knows which files git leaves out, and so never reach GitHub. */
export class IgnoreRules {
  private constructor(
    /** The picked folder, from the top of the repo. Empty when they are the same. */
    private readonly prefix: string,
    private readonly tracked: Set<string>,
    private readonly outer: Rules[],
  ) {}

  static async load(folder: string): Promise<IgnoreRules> {
    const top = await findRepoTop(folder);
    if (!top) return new IgnoreRules("", new Set(), []);
    const names = relative(top, folder).split(sep).filter(Boolean);
    const outer = await rulesFrom(join(top, ".git", "info", "exclude"), "");
    for (let depth = 0; depth < names.length; depth++) {
      const base = names.slice(0, depth).map((n) => `${n}/`).join("");
      outer.push(...(await rulesFrom(join(top, ...names.slice(0, depth), ".gitignore"), base)));
    }
    const prefix = names.map((n) => `${n}/`).join("");
    return new IgnoreRules(prefix, await trackedFiles(join(top, ".git")), outer);
  }

  /** The rules that apply inside a folder, given those of the folder around it. */
  async inside(directory: string, path: string, around: Rules[] = this.outer): Promise<Rules[]> {
    return [...around, ...(await rulesFrom(join(directory, ".gitignore"), this.prefix + toRepoPath(path)))];
  }

  /** Git keeps following a file it already has, even when a rule added later says to ignore it. */
  isTracked(path: string): boolean {
    return this.tracked.has(this.prefix + path);
  }

  hasTrackedInside(path: string): boolean {
    const start = this.prefix + path;
    for (const file of this.tracked) if (file.startsWith(start)) return true;
    return false;
  }

  /** Folder paths end in "/". The closest rules win, as in git. */
  matches(path: string, rules: Rules[]): boolean {
    const full = this.prefix + path;
    for (const { base, rules: own } of rules.toReversed()) {
      const { ignored, unignored } = own.test(full.slice(base.length));
      if (ignored) return true;
      if (unignored) return false;
    }
    return false;
  }
}

export type { Rules };
