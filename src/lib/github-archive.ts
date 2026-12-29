import "server-only";
import type { Files } from "@/scanner/types";
import { callGitHub, UserError } from "./github-api";
import { archivePath, GITHUB_DOWNLOADS } from "./github-endpoints";
import type { Repo } from "./github-repos";
import { HttpStatus } from "./http";
import { SECOND_MS } from "./time";
import { TooLarge, unpack } from "./unpack";

const DOWNLOAD_TIMEOUT_MS = 60 * SECOND_MS;
const EMPTY_REPO: HttpStatus[] = [HttpStatus.NotFound, HttpStatus.Conflict];

const emptyRepo = () => new UserError("This repo is empty, so there is nothing to check yet.", HttpStatus.NotFound);
const downloadFailed = () => new UserError("We could not download the repo from GitHub. Try again in a minute.", HttpStatus.BadGateway);

/** GitHub answers with a link that works for a few minutes. It opens private code, so never log it. */
async function downloadLink(repo: Repo, token: string, signal: AbortSignal): Promise<string> {
  const response = await callGitHub(archivePath(repo.owner.login, repo.name, repo.default_branch), token, signal).catch((error: unknown) => {
    throw error instanceof UserError && EMPTY_REPO.includes(error.status) ? emptyRepo() : error;
  });
  const link = response.headers.get("location");
  if (!link || !URL.canParse(link) || new URL(link).origin !== GITHUB_DOWNLOADS) throw downloadFailed();
  return link;
}

/** Reads the code into memory. The sign-in token goes to the GitHub API only, not to the download server. */
export async function downloadRepo(repo: Repo, token: string, signal: AbortSignal): Promise<Files> {
  const link = await downloadLink(repo, token, signal);
  const response = await fetch(link, { redirect: "error", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS)]) });
  if (response.status === HttpStatus.NotFound) throw emptyRepo();
  if (!response.ok || !response.body) throw downloadFailed();
  try {
    return await unpack(response.body);
  } catch (error) {
    if (error instanceof TooLarge) throw new UserError("This repo is too large for us to check.", HttpStatus.TooLarge);
    throw error;
  }
}
