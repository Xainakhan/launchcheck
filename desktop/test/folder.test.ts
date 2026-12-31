import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { RuleId } from "@/scanner";
import { samples } from "../../test/samples";
import { fake } from "../../test/samples/keys";
import { scanFolder } from "../src/main/scan-folder";
import { FolderTooLarge, readFolder } from "../src/main/read-folder";

let root: string;
beforeEach(() => void (root = mkdtempSync(join(tmpdir(), "launchcheck-"))));
afterEach(() => rmSync(root, { recursive: true, force: true }));

function put(files: Record<string, string | Buffer>, folder = root) {
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(folder, path)), { recursive: true });
    writeFileSync(join(folder, path), text);
  }
}
const git = (...args: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t.test", ...args], { cwd: root, stdio: "pipe" });
const read = async (folder = root) => {
  const { files, leftOut } = await readFolder(folder);
  return { paths: [...files.keys()].sort(), leftOut };
};
async function report(folder = root) {
  const outcome = await scanFolder(folder, () => {});
  if (!("report" in outcome)) throw new Error(JSON.stringify(outcome));
  return outcome.report;
}

test.each(samples)("a folder gives the planted problems of $name", async ({ files, planted }) => {
  put(files);
  const found = (await report()).findings.flatMap((f) => f.places.map((p) => `${f.id} in ${p.file}`));
  expect(found.sort()).toEqual(planted.map(([rule, file]) => `${rule} in ${file}`).sort());
});

test("files that git ignores are left out and named", async () => {
  git("init", "-q");
  put({ ".gitignore": ".env*\n!.env.example\n/private/\n*.log.txt\n", ".env.local": `K=${fake.openai}`, ".env.example": "K=", "private/a.ts": "x", "src/a.ts": "x", "src/b.log.txt": "x", "node_modules/m/i.js": "x" });
  expect(await read()).toEqual({ paths: [".env.example", "src/a.ts"], leftOut: { ignored: 2, ignoredSettings: [".env.local"], unreadable: 0 } });
});

test("a file that git already has is checked, even if a later rule ignores it", async () => {
  git("init", "-q");
  put({ ".env": "A=1", "secret/k.ts": "x" });
  git("add", ".");
  put({ ".gitignore": ".env\nsecret/\n", "secret/new.ts": "x" });
  for (const version of ["2", "4"]) {
    git("update-index", "--index-version", version);
    expect((await read()).paths).toEqual([".env", ".gitignore", "secret/k.ts"].filter((p) => p !== ".gitignore"));
  }
});

test("rules above and below the picked folder count", async () => {
  git("init", "-q");
  put({ ".gitignore": "*.local.ts\n", "web/a.ts": "x", "web/b.local.ts": "x", "web/lib/.gitignore": "!keep.local.ts\nc.ts\n", "web/lib/keep.local.ts": "x", "web/lib/c.ts": "x" });
  expect((await read(join(root, "web"))).paths).toEqual(["a.ts", "lib/keep.local.ts"]);
});

test("a broken git index does not stop the check", async () => {
  put({ ".git/index": "DIRC\0\0\0\x02\0\0\xff\xff", "a.ts": "x" });
  expect((await read()).paths).toEqual(["a.ts"]);
});

test("links are never followed", async () => {
  const outside = mkdtempSync(join(tmpdir(), "outside-"));
  put({ "secret.ts": "x" }, outside);
  put({ "a.ts": "x" });
  symlinkSync(join(outside, "secret.ts"), join(root, "file.ts"));
  symlinkSync(outside, join(root, "folder"), "junction");
  expect((await read()).paths).toEqual(["a.ts"]);
  rmSync(outside, { recursive: true });
});

test("a settings file saved by PowerShell is read", async () => {
  put({ ".env": Buffer.from(`\ufeffKEY=${fake.openai}\r\n`, "utf16le") });
  expect((await report()).findings.map((f) => f.id)).toEqual([RuleId.LiveKey]);
});

test("a folder that is too large is refused", async () => {
  put({ "a.ts": "x", "b.ts": "x", "c.ts": "x" });
  await expect(readFolder(root, { seen: 100, files: 2, bytes: 100 })).rejects.toBeInstanceOf(FolderTooLarge);
  await expect(readFolder(root, { seen: 2, files: 9, bytes: 100 })).rejects.toBeInstanceOf(FolderTooLarge);
  await expect(readFolder(root, { seen: 100, files: 9, bytes: 2 })).rejects.toBeInstanceOf(FolderTooLarge);
});

test("an empty or missing folder gets a clear message", async () => {
  expect(await scanFolder(root, () => {})).toHaveProperty("problem");
  expect(await scanFolder(join(root, "gone"), () => {})).toHaveProperty("problem");
});

test("wording fits a folder that may not be online, and no key is shown", async () => {
  put({ ".env": `SESSION_PASSWORD=${fake.generic}\n`, "a.ts": `const k = "${fake.openai}"` });
  const text = JSON.stringify(await report());
  expect(text).not.toMatch(/repo is public|saved in the repo|committed to this repo/);
  expect(text).toContain("is not kept out of git");
  for (const secret of [fake.openai, fake.generic]) expect(text).not.toContain(secret);
});
