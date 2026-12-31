import { lstat, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_FILE_BYTES, shouldRead } from "@/scanner/paths";
import type { Files } from "@/scanner/types";
import type { LeftOut } from "../shared/desktop-api";
import { IgnoreRules, type Rules } from "./ignore-rules";

export class FolderTooLarge extends Error {}

export interface Limits {
  /** Files and folders looked at, read or not. */
  seen: number;
  files: number;
  bytes: number;
}

const LIMITS: Limits = { seen: 300_000, files: 20_000, bytes: 100_000_000 };
const MAX_SETTINGS_NAMED = 3;
const SETTINGS_FILE = /(^|\/)\.env[^/]*$/;
const UTF16_MARK = Buffer.from([0xff, 0xfe]);

/** Windows PowerShell saves text as UTF-16, so a .env made with it would look like a binary file. */
function toText(content: Buffer): string | null {
  if (content.subarray(0, 2).equals(UTF16_MARK)) return content.toString("utf16le", 2);
  return content.includes(0) ? null : content.toString("utf8");
}

/** Whether the scanner reads anything in this folder. It skips node_modules and build output. */
const worthOpening = (folder: string) => shouldRead(`${folder}any.ts`);

/**
 * Reads the code in a folder into memory. It never follows links, so it cannot
 * leave the folder, and it leaves out what git ignores.
 */
export async function readFolder(root: string, limits: Limits = LIMITS): Promise<{ files: Files; leftOut: LeftOut }> {
  const files: Files = new Map();
  const leftOut: LeftOut = { ignored: 0, ignoredSettings: [], unreadable: 0 };
  const ignoring = await IgnoreRules.load(root);
  let seen = 0;
  let bytes = 0;

  function noteIgnored(path: string) {
    leftOut.ignored++;
    if (SETTINGS_FILE.test(path) && leftOut.ignoredSettings.length < MAX_SETTINGS_NAMED) leftOut.ignoredSettings.push(path);
  }

  async function readOne(path: string) {
    try {
      const full = join(root, path);
      const { size } = await lstat(full);
      if (size > MAX_FILE_BYTES) return;
      bytes += size;
      if (bytes > limits.bytes || files.size >= limits.files) throw new FolderTooLarge();
      const text = toText(await readFile(full));
      if (text !== null) files.set(path, text);
    } catch (error) {
      if (error instanceof FolderTooLarge) throw error;
      leftOut.unreadable++;
    }
  }

  /** `path` is empty for the picked folder, else it ends in "/". */
  async function walk(path: string, around: Rules[] | undefined, inIgnored: boolean): Promise<void> {
    const directory = join(root, path);
    const entries = await readdir(directory, { withFileTypes: true }).catch((error: unknown) => {
      if (!path) throw error;
      leftOut.unreadable++;
      return [];
    });
    const rules = await ignoring.inside(directory, path, around);
    for (const entry of entries) {
      if (++seen > limits.seen) throw new FolderTooLarge();
      const child = path + entry.name + (entry.isDirectory() ? "/" : "");
      if (entry.isDirectory()) {
        if (!worthOpening(child)) continue;
        const ignored = inIgnored || ignoring.matches(child, rules);
        if (!ignored || ignoring.hasTrackedInside(child)) await walk(child, rules, ignored);
      } else if (entry.isFile() && shouldRead(child)) {
        if ((inIgnored || ignoring.matches(child, rules)) && !ignoring.isTracked(child)) noteIgnored(child);
        else await readOne(child);
      }
    }
  }

  await walk("", undefined, false);
  return { files, leftOut };
}
