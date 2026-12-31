import { ADVICE } from "./advice";
import { Project } from "./code";
import { findOpenTables } from "./database";
import { withExcerpts } from "./excerpts";
import { toFindings } from "./findings";
import { checkRoutes } from "./routes";
import { findSecrets } from "./secrets";
import { findGluedSql } from "./sql";
import { CheckId, CheckStatus, Severity, Verdict, type CheckResult, type Files, type Finding, type Report } from "./types";

export * from "./types";

const OTHER_SERVERS = /\.(py|rb|php|go|java|kt|cs|rs)$/;

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

/** How a check reads when it found no problems. */
interface Outlook {
  id: CheckId;
  /** Whether there was anything this check knows how to read. */
  able: boolean;
  clear: string;
  unable: string;
  /** Parts of the repo this check could not cover. */
  gaps?: string[];
}

function toResult(findings: Finding[], { id, able, clear, unable, gaps = [] }: Outlook): CheckResult {
  const places = findings.filter((f) => f.check === id).reduce((n, f) => n + f.places.length, 0);
  const describe = (): [CheckStatus, string] => {
    if (places) return [CheckStatus.Problems, `${plural(places, "place")} to look at.`];
    return able ? [CheckStatus.Clear, clear] : [CheckStatus.Unknown, unable];
  };
  const [status, note] = describe();
  return { id, status, note: [note, ...gaps].join(" ") };
}

function findGaps(files: Files, unreadable: number): string[] {
  const gaps: string[] = [];
  if ([...files.keys()].some((f) => OTHER_SERVERS.test(f))) gaps.push("Server code that is not JavaScript or TypeScript was checked only for keys.");
  if (unreadable) gaps.push(`${plural(unreadable, "file")} could not be read.`);
  return gaps;
}

function toVerdict(findings: Finding[], checks: CheckResult[]): Verdict {
  if (findings.some((f) => f.severity !== Severity.Medium)) return Verdict.Stop;
  if (findings.length) return Verdict.FixSoon;
  return checks.some((c) => c.status === CheckStatus.Unknown) ? Verdict.Partial : Verdict.NothingFound;
}

export function scan(files: Files): Report {
  const project = new Project(files);
  const database = findOpenTables(files);
  const { hits, routes } = checkRoutes(project);
  const found = [...findSecrets(files), ...database.hits, ...hits, ...findGluedSql(project)];
  // Findings of equal weight keep this order, so list each check in turn.
  const findings = toFindings(Object.values(CheckId).flatMap((id) => found.filter((h) => ADVICE[h.rule].check === id)));

  const gaps = findGaps(files, project.unreadable.length);
  const routesRead = plural(routes, "route");
  const outlooks: Outlook[] = [
    { id: CheckId.Keys, able: files.size > 0, clear: `No keys found in ${files.size} files.`, unable: "There were no files we could read." },
    {
      id: CheckId.Login,
      able: routes > 0 || database.tables > 0,
      clear: `Nothing open found in ${routesRead}${database.tables ? " and your database rules" : ""}.`,
      unable: "We found no Next.js, Express, Fastify, Hono or Supabase routes to check.",
      gaps,
    },
    { id: CheckId.Input, able: routes > 0, clear: `Nothing found in ${routesRead}.`, unable: "We found no routes that we know how to read.", gaps },
  ];
  const checks = outlooks.map((outlook) => toResult(findings, outlook));

  return { verdict: toVerdict(findings, checks), findings: withExcerpts(findings, files), checks, filesRead: files.size, routesRead: routes };
}
