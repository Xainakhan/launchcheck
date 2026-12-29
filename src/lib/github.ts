import "server-only";
import { z } from "zod";
import type { Files } from "@/scanner/types";
import { archiveUrl, GITHUB_API, GITHUB_JSON, USER_AGENT } from "./github-endpoints";
import { HttpStatus } from "./http";
import { SECOND_MS } from "./time";
import { TooLarge, unpack } from "./unpack";

const API_VERSION = "2022-11-28";
const API_TIMEOUT_MS = 15 * SECOND_MS;
const DOWNLOAD_TIMEOUT_MS = 60 * SECOND_MS;
const REPOS_PER_PAGE = 100;
const MAX_REPO_PAGES = 3;

/** An error whose message is written for the person using the site. */
export class UserError extends Error {
  constructor(message: string, readonly status: HttpStatus = HttpStatus.BadRequest) {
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

function apiError(status: number): UserError {
  switch (status) {
    case HttpStatus.Unauthorized:
      return new UserError("Your GitHub sign-in has ended. Please sign in again.", HttpStatus.Unauthorized);
    case HttpStatus.NotFound:
      return new UserError("We can't find that repo, or it is private. This version checks public repos only.", HttpStatus.NotFound);
    case HttpStatus.Forbidden:
    case HttpStatus.TooManyRequests:
      return new UserError("GitHub is asking us to slow down. Try again in a few minutes.", HttpStatus.TooManyRequests);
    default:
      return new UserError("GitHub did not answer properly. Try again in a minute.", HttpStatus.BadGateway);
  }
}

async function api(path: string, token: string): Promise<unknown> {
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: GITHUB_JSON, "X-GitHub-Api-Version": API_VERSION, "User-Agent": USER_AGENT },
    cache: "no-store",
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  if (!response.ok) throw apiError(response.status);
  return response.json();
}

const canPush = (repo: Repo) => repo.permissions?.push === true;

export async function getViewer(token: string) {
  return z.object({ id: z.number(), login: z.string() }).parse(await api("/user", token));
}

export async function listRepos(token: string): Promise<RepoSummary[]> {
  const repos: Repo[] = [];
  for (let page = 1; page <= MAX_REPO_PAGES; page++) {
    const batch = z.array(Repo).parse(await api(`/user/repos?visibility=public&sort=pushed&per_page=${REPOS_PER_PAGE}&page=${page}`, token));
    repos.push(...batch);
    if (batch.length < REPOS_PER_PAGE) break;
  }
  return repos.filter((r) => !r.private && canPush(r)).map((r) => ({ fullName: r.full_name, description: r.description, language: r.language, pushedAt: r.pushed_at }));
}

/** Only repos the person can already change, so nobody can use this to look for keys in other people's code. */
export async function getOwnPublicRepo(fullName: string, token: string): Promise<Repo> {
  const [owner, name] = fullName.split("/") as [string, string];
  const repo = Repo.parse(await api(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`, token));
  if (repo.private) throw new UserError("This version checks public repos only.", HttpStatus.Forbidden);
  if (!canPush(repo)) throw new UserError("You can check only repos that you can make changes to.", HttpStatus.Forbidden);
  return repo;
}

export async function downloadRepo(repo: Repo, signal: AbortSignal): Promise<Files> {
  const url = archiveUrl(repo.owner.login, repo.name, repo.default_branch);
  const response = await fetch(url, { redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)]) });
  if (response.status === HttpStatus.NotFound) throw new UserError("This repo is empty, so there is nothing to check yet.", HttpStatus.NotFound);
  if (!response.ok || !response.body) throw new UserError("We could not download the repo from GitHub. Try again in a minute.", HttpStatus.BadGateway);
  try {
    return await unpack(response.body);
  } catch (error) {
    if (error instanceof TooLarge) throw new UserError("This repo is too large for us to check.", HttpStatus.TooLarge);
    throw error;
  }
}
