import { explain } from "./advice";
import { Project } from "./code";
import { findOpenTables } from "./database";
import { checkRoutes } from "./routes";
import { findSecrets } from "./secrets";
import type { CheckId, CheckResult, Files, Finding, Report } from "./types";

export type * from "./types";

const OTHER_SERVERS = /\.(py|rb|php|go|java|kt|cs|rs)$/;

export function scan(files: Files): Report {
  const secrets = findSecrets(files);
  const tables = findOpenTables(files);
  const project = new Project(files);
  const code = checkRoutes(project);
  const findings = explain([...secrets, ...tables.hits, ...code.login, ...code.input]);

  const otherServer = [...files.keys()].some((f) => OTHER_SERVERS.test(f));
  const canJudgeRoutes = code.routes > 0;
  const gaps = [
    otherServer && "Server code that is not JavaScript or TypeScript was checked only for keys.",
    project.unreadable.length > 0 && `${project.unreadable.length} ${project.unreadable.length === 1 ? "file" : "files"} could not be read.`,
  ].filter((g) => g !== false);

  const result = (id: CheckId, able: boolean, clear: string, unable: string, extra: string[] = []): CheckResult => {
    const problems = findings.filter((f) => f.check === id).reduce((n, f) => n + f.places.length, 0);
    const status = problems ? "problems" : able ? "clear" : "unknown";
    const note = problems ? `${problems} ${problems === 1 ? "place" : "places"} to look at.` : able ? clear : unable;
    return { id, status, note: [note, ...extra].join(" ") };
  };
  const read = `${code.routes} ${code.routes === 1 ? "route" : "routes"}`;
  const checks = [
    result("keys", files.size > 0, `No keys found in ${files.size} files.`, "There were no files we could read."),
    result("login", canJudgeRoutes || tables.tables > 0, `Nothing open found in ${read}${tables.tables ? " and your database rules" : ""}.`, "We found no Next.js, Express, Fastify, Hono or Supabase routes to check.", gaps),
    result("input", canJudgeRoutes, `Nothing found in ${read}.`, "We found no routes that we know how to read.", gaps),
  ];

  return { verdict: verdict(findings, checks), findings, checks, filesRead: files.size, routesRead: code.routes };
}

function verdict(findings: Finding[], checks: CheckResult[]): Report["verdict"] {
  if (findings.some((f) => f.severity !== "medium")) return "stop";
  if (findings.length) return "fix-soon";
  return checks.some((c) => c.status === "unknown") ? "partial" : "nothing-found";
}
