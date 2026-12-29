import "server-only";
import { z } from "zod";
import { GITHUB_API, GITHUB_JSON, USER_AGENT } from "./github-endpoints";
import { HttpStatus } from "./http";
import { SECOND_MS } from "./time";

const API_VERSION = "2022-11-28";
const API_TIMEOUT_MS = 15 * SECOND_MS;
export const PAGE_SIZE = 100;
const NO_REQUESTS_LEFT = "0";

/** An error whose message is written for the person using the site. */
export class UserError extends Error {
  constructor(message: string, readonly status: HttpStatus = HttpStatus.BadRequest) {
    super(message);
  }
}

export const signInEnded = () => new UserError("Your GitHub sign-in has ended. Please sign in again.", HttpStatus.Unauthorized);

/** GitHub answers 403 both when it is busy and when access is missing. Only the headers tell them apart. */
const isRateLimited = ({ status, headers }: Response) =>
  status === HttpStatus.TooManyRequests || headers.has("retry-after") || headers.get("x-ratelimit-remaining") === NO_REQUESTS_LEFT;

function apiError(response: Response): UserError {
  if (response.status === HttpStatus.Unauthorized) return signInEnded();
  if (isRateLimited(response)) return new UserError("GitHub is asking us to slow down. Try again in a few minutes.", HttpStatus.TooManyRequests);
  switch (response.status) {
    case HttpStatus.NotFound:
      return new UserError("GitHub can't find that repo, or we are not allowed to see it.", HttpStatus.NotFound);
    case HttpStatus.Forbidden:
      return new UserError("GitHub did not let us read that. Check which repos you have shared with us.", HttpStatus.Forbidden);
    default:
      return new UserError("GitHub did not answer properly. Try again in a minute.", HttpStatus.BadGateway);
  }
}

/** Calls GitHub as the signed-in person. Redirects are left to the caller, so the token never follows one. */
export async function callGitHub(path: string, token: string, signal?: AbortSignal): Promise<Response> {
  const timeout = AbortSignal.timeout(API_TIMEOUT_MS);
  const response = await fetch(`${GITHUB_API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: GITHUB_JSON, "X-GitHub-Api-Version": API_VERSION, "User-Agent": USER_AGENT },
    redirect: "manual",
    cache: "no-store",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (response.status >= HttpStatus.BadRequest) throw apiError(response);
  return response;
}

const readJson = async (path: string, token: string): Promise<unknown> => (await callGitHub(path, token)).json();

/** Reads a list page by page, up to `maxPages`. */
export async function readPages<T>(path: string, token: string, page: z.ZodType<T[]>, maxPages: number): Promise<T[]> {
  const items: T[] = [];
  const separator = path.includes("?") ? "&" : "?";
  for (let number = 1; number <= maxPages; number++) {
    const batch = page.parse(await readJson(`${path}${separator}per_page=${PAGE_SIZE}&page=${number}`, token));
    items.push(...batch);
    if (batch.length < PAGE_SIZE) break;
  }
  return items;
}

const Viewer = z.object({ id: z.number(), login: z.string() });
export const getViewer = async (token: string) => Viewer.parse(await readJson("/user", token));
