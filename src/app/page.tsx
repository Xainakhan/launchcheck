import Link from "next/link";
import { Checker } from "@/components/Checker";
import { anthropicKey, authConfig } from "@/lib/env";
import { listRepos, UserError, type RepoSummary } from "@/lib/github";
import { getSession } from "@/lib/session";

const PROBLEMS: Record<string, string> = {
  signin: "Sign-in did not finish. Please try again.",
  busy: "Too many sign-in tries. Wait a few minutes, then try again.",
  setup: "Sign-in is not set up on this site yet. The README explains the three settings it needs.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ problem?: string | string[] }> }) {
  const session = await getSession();
  const { problem } = await searchParams;
  let message = typeof problem === "string" && Object.hasOwn(PROBLEMS, problem) ? PROBLEMS[problem] : undefined;

  if (session) {
    let repos: RepoSummary[] | null = null;
    try {
      repos = await listRepos(session.token);
    } catch (error) {
      message = error instanceof UserError ? error.message : "We could not load your repos from GitHub. Reload the page to try again.";
    }
    if (repos) return <Checker repos={repos} usesAi={!!anthropicKey()} />;
  }

  return (
    <section className="hero">
      {message && (
        <p className="alert" role="alert">
          {message}
        </p>
      )}
      <h1>Is your AI-built app ready to go online?</h1>
      <p className="lead">Pick one of your GitHub repos. We look for the mistakes that AI tools often leave behind, and give you the prompt to fix each one.</p>
      <div className="actions">
        {authConfig() ? (
          <a className="button" href="/api/auth/login">
            Sign in with GitHub
          </a>
        ) : (
          <p className="alert">Sign-in is not set up yet. Add the three settings from the README to switch it on.</p>
        )}
        <Link className="text-link" href="/example">
          See an example report
        </Link>
      </div>
      <dl className="looks-for">
        <div>
          <dt>Exposed keys</dt>
          <dd>Passwords and API keys that anyone could copy from your code.</dd>
        </div>
        <div>
          <dt>Open doors</dt>
          <dd>Pages, routes and database tables that work without logging in.</dd>
        </div>
        <div>
          <dt>Input and limits</dt>
          <dd>Forms that save anything, and features that bots could call all day.</dd>
        </div>
      </dl>
      <p className="fine">We ask GitHub for your public information only. We can&rsquo;t see private repos or change your code, and we don&rsquo;t keep a copy.</p>
    </section>
  );
}
