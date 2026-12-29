import type { Node } from "@babel/types";
import { isFunction, lineOf, unwrap, type Module, type Project } from "../code";
import { isScript, isTestPath } from "../paths";
import { collect, Signal, type Signals } from "../signals";
import { readMiddleware, type Guard } from "./middleware";
import { HttpMethod, RouteKind, type Route } from "./types";

const MIDDLEWARE_FILE = /(^|\/)(src\/)?(middleware|proxy)\.[jt]s$/;
const APP_ROUTE_FILE = /^(.*?)(?:src\/)?app\/(?:(.*)\/)?route\.[jt]sx?$/;
const PAGES_ROUTE_FILE = /^(.*?)(?:src\/)?pages\/(api\/.*)\.[jt]sx?$/;
const PAGE_FILE = /^(.*?)(?:src\/)?app\/(?:(.*)\/)?page\.[jt]sx?$/;
const PRIVATE_PAGE = /(^|\/)(admin|dashboard|account|settings|billing|profile|orders|users|internal)(\/|$)/i;

const ROUTE_METHODS = [HttpMethod.Get, HttpMethod.Post, HttpMethod.Put, HttpMethod.Patch, HttpMethod.Delete];
const LAYOUT_EXTENSIONS = ["tsx", "jsx", "ts", "js"];
const DEFAULT_EXPORT = "default";
const SERVER_ACTION_DIRECTIVE = "use server";

/** What the middleware already does for one path. */
type Context = Pick<Route, "guarded" | "limited">;

const routePath = (segments: string) =>
  "/" +
  segments
    .split("/")
    .filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@") && s !== "index")
    .join("/");

function handlerRoute(project: Project, m: Module, exportName: string, method: HttpMethod, path: string, context: Context): Route[] {
  const handler = project.exported(m, exportName);
  if (!handler) return [];
  const { module, node } = handler;
  return [{ kind: RouteKind.Api, method, path, file: module.path, line: lineOf(node), signals: collect(project, module, node), ...context }];
}

/** A layout above the page may do the login check. */
function layoutChecksLogin(project: Project, file: string): boolean {
  const folders = file.split("/").slice(0, -1);
  for (let depth = folders.length; depth > 0; depth--) {
    for (const extension of LAYOUT_EXTENSIONS) {
      const layout = project.module([...folders.slice(0, depth), `layout.${extension}`].join("/"));
      const target = layout && project.exported(layout, DEFAULT_EXPORT);
      if (target && collect(project, target.module, target.node).has(Signal.Auth)) return true;
    }
  }
  return false;
}

function pageRoute(project: Project, m: Module, path: string, context: Context): Route[] {
  const page = PRIVATE_PAGE.test(path) ? project.exported(m, DEFAULT_EXPORT) : null;
  if (!page) return [];
  const signals = collect(project, page.module, page.node);
  if (!signals.has(Signal.Auth) && layoutChecksLogin(project, m.path)) signals.add(Signal.Auth);
  return [{ kind: RouteKind.Page, method: null, path, file: m.path, line: lineOf(page.node), signals, ...context }];
}

function fileRoutes(project: Project, file: string, guards: Guard[]): Route[] {
  const appRoute = APP_ROUTE_FILE.exec(file);
  const pagesRoute = PAGES_ROUTE_FILE.exec(file);
  const match = appRoute ?? pagesRoute ?? PAGE_FILE.exec(file);
  const m = match ? project.module(file) : null;
  if (!match || !m) return [];

  const path = routePath(match[2] ?? "");
  const inFront = guards.filter((g) => g.root === match[1] || g.root === "");
  const context: Context = { guarded: inFront.some((g) => g.covers(path)), limited: inFront.some((g) => g.limits) };

  if (appRoute) return ROUTE_METHODS.flatMap((method) => handlerRoute(project, m, method, method, path, context));
  if (pagesRoute) return handlerRoute(project, m, DEFAULT_EXPORT, HttpMethod.Any, path, context);
  return pageRoute(project, m, path, context);
}

function hasActionDirective(node: Node): boolean {
  const body = isFunction(node) && "body" in node ? node.body : null;
  if (!body || typeof body !== "object" || !("directives" in body)) return false;
  return (body.directives as { value: { value: string } }[]).some((d) => d.value.value === SERVER_ACTION_DIRECTIVE);
}

/** Server actions are public endpoints too, even though they look like plain functions. */
function serverActions(project: Project, file: string): Route[] {
  const m = project.files.get(file)!.includes(SERVER_ACTION_DIRECTIVE) ? project.module(file) : null;
  if (!m) return [];
  const action = (name: string, node: Node, module: Module): Route => {
    const signals: Signals = collect(project, module, node);
    return { kind: RouteKind.Action, method: null, path: name, file: module.path, line: lineOf(node), signals, guarded: false, limited: false };
  };

  if (!m.directives.includes(SERVER_ACTION_DIRECTIVE)) {
    return [...m.defs].filter(([, node]) => hasActionDirective(node)).map(([name, node]) => action(name, node, m));
  }
  return [...m.exports.keys()].flatMap((name) => {
    const target = project.exported(m, name);
    if (!target) return [];
    const node = unwrap(target.node);
    const callable = isFunction(node) || node.type === "CallExpression";
    return callable ? [action(name === DEFAULT_EXPORT ? "default action" : name, node, target.module)] : [];
  });
}

export function nextRoutes(project: Project): Route[] {
  const files = [...project.files.keys()].filter((f) => isScript(f) && !isTestPath(f));
  const guards = files
    .filter((f) => MIDDLEWARE_FILE.test(f))
    .map((f) => readMiddleware(project, f))
    .filter((g) => g !== null);
  return files.flatMap((file) => [...fileRoutes(project, file, guards), ...serverActions(project, file)]);
}
