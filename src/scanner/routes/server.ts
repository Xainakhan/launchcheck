import type { CallExpression, Node } from "@babel/types";
import { chain, lineOf, unwrap, walk, type Module, type Project } from "../code";
import { isScript, isTestPath } from "../paths";
import { collect, Signal, type Signals } from "../signals";
import { HttpMethod, RouteKind, type Route } from "./types";

const MENTIONS_SERVER_LIB = /express|fastify|hono|koa/i;
const SERVER_LIBS = /^(express|fastify|hono|koa-router|@koa\/router|express-promise-router)$/;
const ROUTER_CHAIN = /^(\w+)(\.(Router|basePath))*$/;
const REQUIRES_ROUTER = /require\(["'](express|@koa\/router)["']\)/;
const ROUTER_NAME = /rout(er|es)$/i;
const MOUNT_VERB = /^(use|addHook|register|route)$/;

const METHOD_OF_VERB = new Map<string, HttpMethod>([
  ["get", HttpMethod.Get],
  ["post", HttpMethod.Post],
  ["put", HttpMethod.Put],
  ["patch", HttpMethod.Patch],
  ["delete", HttpMethod.Delete],
  ["all", HttpMethod.Any],
]);

/** Router variable names by file. */
type Routers = Map<string, Set<string>>;

/** One `app.verb("/path", ...handlers)` call. `owner` is the router it was called on. */
interface RouterCall {
  module: Module;
  call: CallExpression;
  owner: string;
  verb: string;
  pos: number;
  path: string | null;
  handlers: Node[];
}

/** Something that runs in front of other routes, or mounts another router. */
interface Mount {
  owner: string;
  prefix: string;
  signals: Signals;
  pos: number;
  mounts: string[];
}

interface OwnedRoute {
  owner: string;
  pos: number;
  route: Route;
}

const routerId = (file: string, name: string) => `${file}#${name}`;
const trimSlash = (path: string) => path.replace(/\/$/, "");

function addAll(target: Signals, source: Iterable<Signal>) {
  for (const signal of source) target.add(signal);
}

function routerNames(m: Module): Set<string> {
  const names = new Set<string>();
  for (const [name, def] of m.defs) {
    const called = chain(def);
    const root = called.split(".")[0]!;
    const { type } = unwrap(def);
    const required = root === "require" && /\.Router$/.test(called) && REQUIRES_ROUTER.test(m.text);
    const created = (type === "CallExpression" || type === "NewExpression") && SERVER_LIBS.test(m.imports.get(root)?.spec ?? "") && ROUTER_CHAIN.test(called);
    if (required || created) names.add(name);
  }
  return names;
}

function findRouters(project: Project): Routers {
  const routers: Routers = new Map();
  for (const [file, text] of project.files) {
    if (!isScript(file) || isTestPath(file) || !MENTIONS_SERVER_LIB.test(text)) continue;
    const m = project.module(file);
    const names = m ? routerNames(m) : new Set<string>();
    if (names.size) routers.set(file, names);
  }
  return routers;
}

function routerCalls(m: Module, names: Set<string>): RouterCall[] {
  const calls: RouterCall[] = [];
  walk(m.ast, (n) => {
    if (n.type !== "CallExpression" || n.callee.type !== "MemberExpression" || n.callee.object.type !== "Identifier" || !names.has(n.callee.object.name)) return;
    const args = n.arguments as Node[];
    const path = args[0]?.type === "StringLiteral" ? args[0].value : null;
    calls.push({
      module: m,
      call: n,
      owner: routerId(m.path, n.callee.object.name),
      verb: chain(n.callee).split(".")[1] ?? "",
      pos: n.start ?? 0,
      path,
      handlers: args.slice(path === null ? 0 : 1).flatMap((a) => (a.type === "ArrayExpression" ? (a.elements.filter(Boolean) as Node[]) : [a])),
    });
  });
  return calls;
}

/** The file a handler comes from, for `app.use(importedRouter)` and `app.use(require("./router"))`. */
function sourceFile(project: Project, m: Module, handler: Node): string | null {
  const imported = handler.type === "Identifier" ? m.imports.get(handler.name) : undefined;
  if (imported) return project.resolve(m.path, imported.spec);
  const isRequire = handler.type === "CallExpression" && chain(handler) === "require";
  return isRequire && handler.arguments[0]?.type === "StringLiteral" ? project.resolve(m.path, handler.arguments[0].value) : null;
}

function readMount(project: Project, routers: Routers, { module: m, owner, pos, path, handlers }: RouterCall): Mount {
  const signals: Signals = new Set();
  const mounts: string[] = [];
  for (const h of handlers) {
    const inner = unwrap(h);
    const name = inner.type === "Identifier" ? inner.name : "";
    const file = sourceFile(project, m, inner);
    const mounted = file ? routers.get(file) : undefined;
    if (file && mounted) mounts.push(...[...mounted].map((r) => routerId(file, r)));
    else if (routers.get(m.path)?.has(name)) mounts.push(routerId(m.path, name));
    else if (!ROUTER_NAME.test(name)) addAll(signals, collect(project, m, h, { names: true }));
  }
  return { owner, prefix: (path ?? "").replace(/\/?\*$/, ""), signals, pos, mounts };
}

function readRoute(project: Project, { module: m, call, owner, verb, pos, path, handlers }: RouterCall): OwnedRoute[] {
  const method = METHOD_OF_VERB.get(verb);
  if (!method || path === null || !handlers.length) return [];
  const signals: Signals = new Set();
  for (const h of handlers) addAll(signals, collect(project, m, h, { names: true }));
  return [{ owner, pos, route: { kind: RouteKind.Api, method, path, file: m.path, line: lineOf(call), signals, guarded: false, limited: false } }];
}

/** Everything that runs before `owner` at `pos`, including on the routers it is mounted on. */
function inherited(mounts: Mount[], owner: string, path: string, pos: number, seen = new Set<string>()): { signals: Signals; prefix: string } {
  const signals: Signals = new Set();
  let prefix = "";
  if (seen.has(owner)) return { signals, prefix };
  seen.add(owner);
  for (const mount of mounts) {
    const applies = !mount.prefix || path === mount.prefix || path.startsWith(trimSlash(mount.prefix) + "/");
    if (mount.owner === owner && mount.pos < pos && applies && !mount.mounts.length) addAll(signals, mount.signals);
    if (mount.mounts.includes(owner)) {
      const above = inherited(mounts, mount.owner, mount.prefix, mount.pos, seen);
      prefix = above.prefix + trimSlash(mount.prefix);
      addAll(signals, above.signals);
      addAll(signals, mount.signals);
    }
  }
  return { signals, prefix };
}

/** Routes of Express, Fastify, Hono and Koa servers. */
export function serverRoutes(project: Project): Route[] {
  const routers = findRouters(project);
  const calls = [...routers].flatMap(([file, names]) => routerCalls(project.module(file)!, names));
  const mounts = calls.filter((c) => MOUNT_VERB.test(c.verb)).map((c) => readMount(project, routers, c));
  return calls
    .flatMap((c) => readRoute(project, c))
    .map(({ owner, pos, route }) => {
      const above = inherited(mounts, owner, route.path, pos);
      return {
        ...route,
        path: (above.prefix + route.path).replace(/(.)\/$/, "$1") || "/",
        guarded: above.signals.has(Signal.Auth),
        limited: above.signals.has(Signal.Limits),
      };
    });
}
