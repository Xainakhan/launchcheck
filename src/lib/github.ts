import "server-only";
import { z } from "zod";
import type { Files } from "@/scanner";
import { TooLarge, unpack } from "./unpack";

/** An error whose message is written for the person using the site. */
export class UserError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const Repo = z.object({
  name: z.string(),
  full_name: z.string(),
  private: z.boolean(),
  description: z.string().nullable(),
  language: z.string().nullable(),
  default_branch: z.string(),
  pushed_at: z.string().nullable(),
  size: z.number(),
  owner: z.object({ login: z.string() }),
  permissions: z.object({ push: z.boolean() }).optional(),
});
type Repo = z.infer<typeof Repo>;
export type RepoSummary = { fullName: string; description: string | null; language: string | null; pushedAt: string | null };

async function api(path: string, token: string): Promise<unknown> {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "launchcheck" },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (response.status === 401) throw new UserError("Your GitHub sign-in has ended. Please sign in again.", 401);
  if (response.status === 404) throw new UserError("We can't find that repo, or it is private. This version checks public repos only.", 404);
  if (response.status === 403 || response.status === 429) throw new UserError("GitHub is asking us to slow down. Try again in a few minutes.", 429);
  if (!response.ok) throw new UserError("GitHub did not answer properly. Try again in a minute.", 502);
  return response.json();
}

const canPush = (repo: Repo) => repo.permissions?.push === true;

export async function getViewer(token: string) {
  return z.object({ id: z.number(), login: z.string() }).parse(await api("/user", token));
}

export async function listRepos(token: string): Promise<RepoSummary[]> {
  const repos: Repo[] = [];
  for (let page = 1; page <= 3; page++) {
    const batch = z.array(Repo).parse(await api(`/user/repos?visibility=public&sort=pushed&per_page=100&page=${page}`, token));
    repos.push(...batch);
    if (batch.length < 100) break;
  }
  return repos.filter((r) => !r.private && canPush(r)).map((r) => ({ fullName: r.full_name, description: r.description, language: r.language, pushedAt: r.pushed_at }));
}

/** Only repos the person can already change, so nobody can use this to look for keys in other people's code. */
export async function getOwnPublicRepo(fullName: string, token: string): Promise<Repo> {
  const [owner, name] = fullName.split("/") as [string, string];
  const repo = Repo.parse(await api(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, token));
  if (repo.private) throw new UserError("This version checks public repos only.", 403);
  if (!canPush(repo)) throw new UserError("You can check only repos that you can make changes to.", 403);
  return repo;
}

export async function downloadRepo(repo: Repo, signal: AbortSignal): Promise<Files> {
  const branch = repo.default_branch.split("/").map(encodeURIComponent).join("/");
  const url = `https://codeload.github.com/${encodeURIComponent(repo.owner.login)}/${encodeURIComponent(repo.name)}/tar.gz/refs/heads/${branch}`;
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(60_000)]) });
  if (response.status === 404) throw new UserError("This repo is empty, so there is nothing to check yet.", 404);
  if (!response.ok || !response.body) throw new UserError("We could not download the repo from GitHub. Try again in a minute.", 502);
  try {
    return await unpack(response.body);
  } catch (error) {
    if (error instanceof TooLarge) throw new UserError("This repo is too large for us to check.", 413);
    throw error;
  }
}
