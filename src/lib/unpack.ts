import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { extract } from "tar-stream";
import { MAX_FILE_BYTES, shouldRead } from "@/scanner/paths";
import type { Files } from "@/scanner/types";

export class TooLarge extends Error {}

export interface Limits {
  download: number;
  unpacked: number;
  kept: number;
  files: number;
}

export const LIMITS: Limits = { download: 50_000_000, unpacked: 300_000_000, kept: 40_000_000, files: 8_000 };

/**
 * Reads a .tar.gz in memory. Nothing is written to disk and nothing in it is run.
 * The limits stop a small archive from unpacking into something huge.
 */
export async function unpack(archive: ReadableStream<Uint8Array>, limits: Limits = LIMITS): Promise<Files> {
  const files: Files = new Map();
  let downloaded = 0;
  let unpacked = 0;
  let kept = 0;

  const source = Readable.fromWeb(archive as import("node:stream/web").ReadableStream<Uint8Array>);
  const gunzip = createGunzip();
  const tar = extract();
  const stop = (error: Error) => {
    source.destroy();
    gunzip.destroy();
    tar.destroy(error);
  };
  source.on("data", (chunk: Uint8Array) => (downloaded += chunk.length) > limits.download && stop(new TooLarge()));
  gunzip.on("data", (chunk: Buffer) => (unpacked += chunk.length) > limits.unpacked && stop(new TooLarge()));
  source.on("error", stop);
  gunzip.on("error", stop);
  source.pipe(gunzip).pipe(tar);

  for await (const entry of tar) {
    const { name, type, size = 0 } = entry.header;
    // GitHub wraps everything in one folder named after the repo.
    const path = name.split("/").slice(1).join("/");
    if (type !== "file" || !path || size > MAX_FILE_BYTES || !shouldRead(path)) {
      entry.resume();
      continue;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of entry) chunks.push(chunk as Buffer);
    kept += size;
    if (kept > limits.kept || files.size >= limits.files) {
      stop(new TooLarge());
      throw new TooLarge();
    }
    const content = Buffer.concat(chunks);
    if (!content.includes(0)) files.set(path, content.toString("utf8"));
  }
  return files;
}
