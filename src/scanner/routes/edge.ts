import type { Project } from "../code";
import { collect } from "../signals";
import { HttpMethod, RouteKind, type Route } from "./types";

/** Supabase checks the login on edge functions unless config.toml switches that off. */
export function edgeFunctions(project: Project): Route[] {
  const routes: Route[] = [];
  for (const file of project.files.keys()) {
    const match = /^(.*?)supabase\/functions\/([^/_][^/]*)\/index\.[jt]sx?$/.exec(file);
    const m = match ? project.module(file) : null;
    if (!match || !m) continue;
    const config = project.files.get(`${match[1]}supabase/config.toml`) ?? "";
    const section = config.split(/^\s*\[/m).find((s) => s.startsWith(`functions.${match[2]}]`) || s.startsWith(`functions."${match[2]}"]`)) ?? "";
    const signals = collect(project, m, m.ast);
    routes.push({ kind: RouteKind.Api, method: HttpMethod.Post, path: `/functions/${match[2]}`, file, line: 1, signals, guarded: !/^\s*verify_jwt\s*=\s*false/m.test(section), limited: false });
  }
  return routes;
}
