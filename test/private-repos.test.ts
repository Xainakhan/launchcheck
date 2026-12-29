import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { snippet } from "@/lib/explain";
import { downloadRepo } from "@/lib/github-archive";
import { chooseReposUrl } from "@/lib/github-endpoints";
import { findOwnRepo, listRepos } from "@/lib/github-repos";
import { HttpStatus } from "@/lib/http";
import { redact } from "@/scanner/secrets";
import { fakeGitHub, TOKEN } from "./fake-github";

const PRIVATE_REPO = "ann/diary";
const never = new AbortController().signal;

function useGitHub(options?: Parameters<typeof fakeGitHub>[0]) {
  const github = fakeGitHub(options);
  vi.stubGlobal("fetch", github.fetch);
  return github;
}

beforeEach(() => vi.stubEnv("GITHUB_APP_SLUG", "launchcheck-test"));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

test("lists shared private repos next to public ones, once each and newest first", async () => {
  useGitHub();
  expect((await listRepos(TOKEN)).map((r) => [r.fullName, r.isPrivate])).toEqual([
    [PRIVATE_REPO, true],
    ["ann/site", false],
  ]);
});

test("without a GitHub App, private repos are neither listed nor asked for", async () => {
  vi.stubEnv("GITHUB_APP_SLUG", "");
  const { calls } = useGitHub();
  expect((await listRepos(TOKEN)).map((r) => r.fullName)).toEqual(["ann/site"]);
  expect(calls.some((c) => c.url.includes("installations"))).toBe(false);
  await expect(findOwnRepo(PRIVATE_REPO, TOKEN)).rejects.toMatchObject({ status: HttpStatus.NotFound });
});

test("repos that were not shared, or that the person can't change, are refused", async () => {
  useGitHub();
  for (const name of ["ann/secret", "team/read-only"]) await expect(findOwnRepo(name, TOKEN)).rejects.toMatchObject({ status: HttpStatus.NotFound });
});

test("a sign-in from before the GitHub App asks the person to sign in again", async () => {
  useGitHub({ hasApp: false });
  await expect(listRepos(TOKEN)).rejects.toMatchObject({ status: HttpStatus.Unauthorized });
});

test("private code is downloaded without sending the token to the download server", async () => {
  const { calls } = useGitHub();
  const files = await downloadRepo(await findOwnRepo(PRIVATE_REPO, TOKEN), TOKEN, never);
  expect([...files]).toEqual([["src/a.ts", "let a"]]);
  expect(calls.at(-1)).toMatchObject({ url: expect.stringContaining("codeload.github.com"), token: null });
  expect(calls.slice(0, -1).every((c) => c.token === `Bearer ${TOKEN}`)).toBe(true);
});

test("a download link that leaves GitHub is not followed", async () => {
  const { calls } = useGitHub({ link: "https://codeload.github.com.evil.test/x" });
  const repo = await findOwnRepo(PRIVATE_REPO, TOKEN);
  await expect(downloadRepo(repo, TOKEN, never)).rejects.toMatchObject({ status: HttpStatus.BadGateway });
  expect(calls.some((c) => c.url.includes("evil.test"))).toBe(false);
});

test("the address for choosing repos can't be bent by the setting", () => {
  expect(chooseReposUrl("a/../b?c")).toBe("https://github.com/apps/a%2F..%2Fb%3Fc/installations/new");
});

const KEY_LINE = "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7";

test("every line of a private key is removed, and line numbers stay the same", () => {
  const code = ["const pem = `-----BEGIN PRIVATE KEY-----", KEY_LINE, KEY_LINE, "c2hvcnQ=", "-----END PRIVATE KEY-----`;", "save();"].join("\n");
  const clean = redact(code);
  expect(clean).not.toMatch(/MIIE|c2hvcnQ/);
  expect(clean.split("\n")).toHaveLength(code.split("\n").length);
  expect(clean.split("\n").at(-1)).toBe("save();");
});

test("a key that starts above the shown code, or is cut by a long line, is not sent to the AI", () => {
  const pem = ["-----BEGIN PRIVATE KEY-----", ...Array.from({ length: 20 }, () => KEY_LINE), "-----END PRIVATE KEY-----", "save();"].join("\n");
  expect(snippet(new Map([["a.ts", pem]]), "a.ts", 22)).not.toContain("MIIE");
  const cut = " ".repeat(185) + "AKIA" + "QWERTYUIOPASDFGH";
  expect(snippet(new Map([["b.ts", cut]]), "b.ts", 1)).not.toContain("AKIA");
});
