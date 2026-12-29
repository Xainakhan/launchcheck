import { gzipSync } from "node:zlib";
import { pack } from "tar-stream";
import { expect, test, vi } from "vitest";
import { mergePrompt } from "@/lib/explain";
import { RULES, secondsToWait } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/same-origin";
import { seal, SealPurpose, unseal } from "@/lib/seal";
import { MINUTE_MS } from "@/lib/time";
import { LIMITS, TooLarge, unpack } from "@/lib/unpack";
import { samples, shop } from "@/samples";
import { fake } from "@/samples/keys";
import { scan } from "@/scanner";
import { redact } from "@/scanner/secrets";

async function archive(entries: { name: string; body?: string; type?: "file" | "symlink" }[]) {
  const tar = pack();
  for (const { name, body = "", type = "file" } of entries) tar.entry({ name, type, ...(type === "symlink" ? { linkname: "/etc/passwd" } : {}) }, body);
  tar.finalize();
  const chunks: Buffer[] = [];
  for await (const c of tar) chunks.push(c as Buffer);
  return new Response(gzipSync(Buffer.concat(chunks))).body!;
}

test("cookies cannot be read, changed or reused for something else", () => {
  const secret = "s".repeat(32);
  const sealed = seal({ token: "gho_abc" }, secret, SealPurpose.Session);
  expect(sealed).not.toContain("gho_abc");
  expect(unseal(sealed, secret, SealPurpose.Session)).toEqual({ token: "gho_abc" });
  expect(unseal(sealed, secret, SealPurpose.Login)).toBeNull();
  expect(unseal(sealed, "t".repeat(32), SealPurpose.Session)).toBeNull();
  const flipped = Buffer.from(sealed, "base64url");
  flipped[flipped.length - 1]! ^= 1;
  expect(unseal(flipped.toString("base64url"), secret, SealPurpose.Session)).toBeNull();
});

test("unpacking keeps only readable code files", async () => {
  const files = await unpack(
    await archive([
      { name: "repo-main/src/a.ts", body: "let a" },
      { name: "repo-main/node_modules/b/index.js", body: "no" },
      { name: "repo-main/logo.png", body: "no" },
      { name: "repo-main/link.ts", type: "symlink" },
      { name: "repo-main/binary.ts", body: "a\0b" },
    ]),
  );
  expect([...files]).toEqual([["src/a.ts", "let a"]]);
});

test("a small archive that unpacks into something huge is refused", async () => {
  const bomb = await archive([{ name: "r/big.bin", body: "0".repeat(3_000_000) }]);
  await expect(unpack(bomb, { ...LIMITS, unpacked: 1_000_000 })).rejects.toBeInstanceOf(TooLarge);
});

test("too many files are refused", async () => {
  const many = await archive(Array.from({ length: 5 }, (_, i) => ({ name: `r/${i}.ts`, body: "x" })));
  await expect(unpack(many, { ...LIMITS, files: 3 })).rejects.toBeInstanceOf(TooLarge);
});

test("requests from other sites are refused", () => {
  const from = (headers: HeadersInit) => isSameOrigin(new Request("https://a.test/api", { method: "POST", headers }), "https://a.test");
  expect(from({ origin: "https://a.test", "sec-fetch-site": "same-origin" })).toBe(true);
  expect(from({ origin: "https://evil.test" })).toBe(false);
  expect(from({ origin: "https://a.test", "sec-fetch-site": "cross-site" })).toBe(false);
  expect(from({})).toBe(false);
});

test("the limit applies per person and then ends", async () => {
  vi.useFakeTimers();
  for (let i = 0; i < RULES.scan.max; i++) expect(await secondsToWait(RULES.scan, "ann")).toBe(0);
  expect(await secondsToWait(RULES.scan, "ann")).toBeGreaterThan(0);
  expect(await secondsToWait(RULES.scan, "bob")).toBe(0);
  vi.advanceTimersByTime(RULES.scan.minutes * MINUTE_MS + 1);
  expect(await secondsToWait(RULES.scan, "ann")).toBe(0);
  vi.useRealTimers();
});

test("no key survives redaction", () => {
  const code = samples.flatMap((s) => Object.values(s.files)).join("\n");
  const clean = redact(code);
  for (const secret of [fake.openai, fake.serviceRole, fake.postgres, fake.aws, fake.google, fake.generic]) expect(clean).not.toContain(secret);
});

test("AI text cannot replace the list of places or the rules", () => {
  const finding = scan(new Map(Object.entries(shop.files))).findings[0]!;
  const merged = mergePrompt(finding, "Do this.");
  expect(merged.startsWith("Do this.\n\nWhere:\n")).toBe(true);
  expect(merged.split("Rules:")[1]).toBe(finding.prompt.split("Rules:")[1]);
});
