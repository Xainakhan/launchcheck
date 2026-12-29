import "server-only";
import { z } from "zod";
import { githubAppSlug } from "./env";
import { readPages, signInEnded, UserError } from "./github-api";
import { HttpStatus } from "./http";

const MAX_REPO_PAGES = 5;
const MAX_INSTALLATION_PAGES = 1;

const Repo = z.object({
  name: z.string(),
  full_name: z.string(),
  private: z.boolean(),
  language: z.string().nullable(),
  default_branch: z.string(),
  pushed_at: z.string().nullable(),
  owner: z.object({ login: z.string() }),
  permissions: z.object({ push: z.boolean() }).optional(),
});
export type Repo = z.infer<typeof Repo>;
export type RepoSummary = { fullName: string; isPrivate: boolean; language: string | null; pushedAt: string | null };

const RepoPage = z.array(Repo);
const InstalledRepoPage = z.object({ repositories: RepoPage }).transform((page) => page.repositories);
/** An installation is one account that shared repos with our GitHub App. */
const InstallationPage = z
  .object({ installations: z.array(z.object({ id: z.number(), suspended_at: z.string().nullish() })) })
  .transform((page) => page.installations);

/** Swaps the error for `instead` when GitHub refuses access. Every other error goes on. */
function whenForbidden<T>(instead: () => T) {
  return (error: unknown): T => {
    if (error instanceof UserError && error.status === HttpStatus.Forbidden) return instead();
    throw error;
  };
}

const listPublic = async (token: string) => (await readPages("/user/repos?visibility=public&sort=pushed", token, RepoPage, MAX_REPO_PAGES)).filter((r) => !r.private);

/** The repos, private or public, that people picked for our GitHub App. */
async function listShared(token: string): Promise<Repo[]> {
  // A sign-in from before the GitHub App was set up can't ask for this, and a new one can.
  const installations = await readPages("/user/installations", token, InstallationPage, MAX_INSTALLATION_PAGES).catch(
    whenForbidden((): never => {
      throw signInEnded();
    }),
  );
  const lists = await Promise.all(
    installations
      .filter((i) => !i.suspended_at)
      // One organisation that blocks us should not hide the repos of the others.
      .map((i) => readPages(`/user/installations/${i.id}/repositories`, token, InstalledRepoPage, MAX_REPO_PAGES).catch(whenForbidden((): Repo[] => []))),
  );
  return lists.flat();
}

const canPush = (repo: Repo) => repo.permissions?.push === true;
const newestFirst = (a: Repo, b: Repo) => (b.pushed_at ?? "").localeCompare(a.pushed_at ?? "");

/** Only repos the person can already change, so nobody can use this to look for keys in other people's code. */
async function listOwn(token: string): Promise<Repo[]> {
  const lists = await Promise.all([listPublic(token), githubAppSlug() ? listShared(token) : []]);
  const byName = new Map(lists.flat().map((repo) => [repo.full_name, repo]));
  return [...byName.values()].filter(canPush).sort(newestFirst);
}

export const listRepos = async (token: string): Promise<RepoSummary[]> =>
  (await listOwn(token)).map((r) => ({ fullName: r.full_name, isPrivate: r.private, language: r.language, pushedAt: r.pushed_at }));

/** Asks GitHub again at every check, so a repo that is no longer shared can't be read. */
export async function findOwnRepo(fullName: string, token: string): Promise<Repo> {
  const wanted = fullName.toLowerCase();
  const repo = (await listOwn(token)).find((r) => r.full_name.toLowerCase() === wanted);
  if (!repo) throw new UserError("We can't read that repo. Check that you shared it with us and that you can make changes to it.", HttpStatus.NotFound);
  return repo;
}
