import { readFile } from "node:fs/promises";

const HEADER_BYTES = 12;
/** Fixed part of an entry, up to the end of its flags. */
const ENTRY_BYTES = 62;
const FLAGS_AT = 60;
const EXTENDED = 0x4000;

/** Version 4 stores how many characters to drop from the path before it, in git's own number format. */
function readOffset(data: Buffer, start: number): { value: number; next: number } {
  let at = start;
  let byte = data.readUInt8(at++);
  let value = byte & 0x7f;
  while (byte & 0x80) {
    byte = data.readUInt8(at++);
    value = (value + 1) * 128 + (byte & 0x7f);
  }
  return { value, next: at };
}

export function parseIndex(data: Buffer): Set<string> {
  const version = data.readUInt32BE(4);
  if (data.toString("latin1", 0, 4) !== "DIRC" || version < 2 || version > 4) throw new Error("Unknown git index");
  const paths = new Set<string>();
  const count = data.readUInt32BE(8);
  let at = HEADER_BYTES;
  let previous = Buffer.alloc(0);
  for (let i = 0; i < count; i++) {
    const start = at;
    at += ENTRY_BYTES + (data.readUInt16BE(start + FLAGS_AT) & EXTENDED ? 2 : 0);
    let kept = Buffer.alloc(0);
    if (version === 4) {
      const { value, next } = readOffset(data, at);
      kept = previous.subarray(0, previous.length - value);
      at = next;
    }
    const end = data.indexOf(0, at);
    if (end === -1) throw new Error("Broken git index");
    previous = Buffer.concat([kept, data.subarray(at, end)]);
    paths.add(previous.toString("utf8"));
    // Older versions fill each entry up with zeros to a multiple of eight.
    at = version === 4 ? end + 1 : start + Math.ceil((end + 1 - start) / 8) * 8;
  }
  return paths;
}

/**
 * The files git keeps, by path from the top of the repo. Read from git's own
 * list instead of running git, because a repo's settings can make git start other programs.
 */
export async function trackedFiles(gitDir: string): Promise<Set<string>> {
  try {
    return parseIndex(await readFile(`${gitDir}/index`));
  } catch {
    return new Set();
  }
}
