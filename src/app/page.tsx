import { Checker } from "@/components/checker/Checker";
import { Landing } from "@/components/home/Landing";
import { anthropicKey, authConfig, githubAppSlug } from "@/lib/env";
import { UserError } from "@/lib/github-api";
import { chooseReposUrl } from "@/lib/github-endpoints";
import { listRepos, type RepoSummary } from "@/lib/github-repos";
import { AppParam } from "@/lib/paths";
import { parseRepoName } from "@/lib/repo-name";
import { getSession } from "@/lib/session";
import { signInProblemMessage } from "@/lib/sign-in-problem";

type Params = Partial<Record<AppParam, string | string[]>>;
type Loaded = { repos: RepoSummary[] } | { problem: string };

async function loadRepos(token: string): Promise<Loaded> {
  try {
    return { repos: await listRepos(token) };
  } catch (error) {
    return { problem: error instanceof UserError ? error.message : "We could not load your repos from GitHub. Reload the page to try again." };
  }
}

export default async function Home({ searchParams }: { searchParams: Promise<Params> }) {
  const { repo, problem } = await searchParams;
  const wanted = parseRepoName(typeof repo === "string" ? repo : null) ?? undefined;
  const session = await getSession();
  const loaded: Loaded | null = session && (await loadRepos(session.token));
  const appSlug = githubAppSlug();
  if (loaded && "repos" in loaded) return <Checker wanted={wanted} repos={loaded.repos} usesAi={!!anthropicKey()} shareUrl={appSlug && chooseReposUrl(appSlug)} />;

  const message = loaded?.problem ?? signInProblemMessage(problem);
  return <Landing wanted={wanted} message={message} canSignIn={!!authConfig()} readsPrivate={!!appSlug} />;
}
