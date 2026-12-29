import { gzipSync } from "node:zlib";
import { pack } from "tar-stream";

export const TOKEN = "ghu_token_of_ann";
const DOWNLOAD_LINK = "https://codeload.github.com/ann/diary/legacy.tar.gz/refs/heads/main?token=temporary";
const REFUSED = { status: 403 };

interface FakeEntry {
  name: string;
  body?: string;
  type?: "file" | "symlink";
}

/** Packs files the way GitHub does. */
export async function archive(entries: FakeEntry[]): Promise<ReadableStream<Uint8Array>> {
  const tar = pack();
  for (const { name, body = "", type = "file" } of entries) tar.entry({ name, type, ...(type === "symlink" ? { linkname: "/etc/passwd" } : {}) }, body);
  tar.finalize();
  const chunks: Buffer[] = [];
  for await (const chunk of tar) chunks.push(chunk as Buffer);
  return new Response(gzipSync(Buffer.concat(chunks))).body!;
}

const repo = (fullName: string, isPrivate: boolean, pushed_at: string, push = true) => {
  const [login, name] = fullName.split("/") as [string, string];
  return { name, full_name: fullName, private: isPrivate, language: "TypeScript", default_branch: "main", pushed_at, owner: { login }, permissions: { push } };
};
const site = repo("ann/site", false, "2026-01-01T00:00:00Z");

export interface FakeCall {
  url: string;
  token: string | null;
}

/**
 * Stands in for GitHub. Ann shared one private repo from her own account and one she can only
 * read. A second organisation blocks us and a third is suspended.
 */
export function fakeGitHub({ link = DOWNLOAD_LINK, hasApp = true } = {}) {
  const calls: FakeCall[] = [];
  const answers: Record<string, () => Response | Promise<Response>> = {
    "/user/repos": () => Response.json([site]),
    "/user/installations": () =>
      hasApp ? Response.json({ installations: [{ id: 1 }, { id: 2 }, { id: 3, suspended_at: "2026-01-01T00:00:00Z" }] }) : new Response(null, REFUSED),
    "/user/installations/1/repositories": () =>
      Response.json({ repositories: [site, repo("ann/diary", true, "2026-02-01T00:00:00Z"), repo("team/read-only", true, "2026-03-01T00:00:00Z", false)] }),
    "/user/installations/2/repositories": () => new Response(null, REFUSED),
    "/repos/ann/diary/tarball/refs/heads/main": () => new Response(null, { status: 302, headers: { location: link } }),
    "/ann/diary/legacy.tar.gz/refs/heads/main": async () => new Response(await archive([{ name: "ann-diary-1/src/a.ts", body: "let a" }])),
  };
  const fetch = async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    calls.push({ url: request.url, token: request.headers.get("authorization") });
    return (await answers[new URL(request.url).pathname]?.()) ?? new Response(null, { status: 404 });
  };
  return { calls, fetch };
}
