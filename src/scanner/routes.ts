import type { CallExpression, Node } from "@babel/types";
import { chain, isFunction, lineOf, unwrap, walk, type Module, type Project } from "./code";
import { isScript, isTestPath } from "./paths";
import { collect, gluedSql, type Signals } from "./signals";
import type { Hit } from "./types";

interface Route {
  kind: "api" | "action" | "page";
  method: string;
  path: string;
  file: string;
  line: number;
  signals: Signals;
  /** Something in front of the route (middleware, a layout) already checks the login. */
  guarded: boolean;
  limited: boolean;
}

const ADMIN = /(^|[/_-])(admin|internal|superuser|backoffice)([/_-]|$)/i;
const PRIVATE_PAGE = /(^|\/)(admin|dashboard|account|settings|billing|profile|orders|users|internal)(\/|$)/i;
const LOGIN = /(^|[/_-])(log-?in|sign-?in|sign-?up|register|forgot(-?password)?|reset(-?password)?|verify(-?(otp|code|email))?|otp|magic-?link|token)([/_-]|$)/i;
const PUBLIC =
  /(^|[/_-])(auth|log-?in|log-?out|sign-?(in|up|out)|register|forgot|reset|verify|otp|magic-?link|callback|nextauth|health|healthz|ping|status|contact|newsletter|subscribe|waitlist|feedback|og|sitemap|robots|rss|feed|public|csrf|unsubscribe)([/_.-]|$)/i;
const WEBHOOK = /web-?hooks?([/_-]|$)/i;
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];

const routePath = (segments: string) => "/" + segments.split("/").filter((s) => s && !/^\(.*\)$/.test(s) && !s.startsWith("@") && s !== "index").join("/");

/* ---------- Next.js middleware ---------- */

interface Guard {
  root: string;
  covers: (path: string) => boolean;
  limits: boolean;
}

function matcherToRegExp(matcher: string): RegExp | null {
  try {
    const source = matcher.replace(/\/:\w+\*/g, "(?:/.*)?").replace(/\/:\w+\+/g, "/.+").replace(/\/:\w+\?/g, "(?:/[^/]+)?").replace(/:\w+(?=\()/g, "").replace(/:\w+/g, "[^/]+");
    return source.length > 500 ? null : new RegExp(`^${source}/?$`);
  } catch {
    return null;
  }
}

/** Reads which paths a middleware file covers. Calling an auth library there is not enough: it has to turn people away. */
function readMiddleware(project: Project, file: string): Guard | null {
  const m = project.module(file);
  if (!m) return null;
  const signals = collect(project, m, m.ast);
  const text = m.text;
  const wholesale =
    /export\s*\{[^}]*\bauth\s+as\s+(middleware|proxy|default)|export\s*\{\s*default[^}]*\}\s*from\s*["']next-auth\/middleware/.test(text) || /export\s+default\s+(withAuth|auth)\b/.test(text);
  const protects = wholesale || (signals.has("auth") && signals.has("rejects"));

  const matchers: string[] = [];
  const listed: string[] = [];
  // The path list often sits in a helper, such as Supabase's updateSession.
  const helpers = [...m.imports.values()].map((i) => project.resolve(file, i.spec)).map((f) => (f ? project.module(f) : null)).filter((h) => h !== null);
  for (const source of [m, ...helpers]) walk(source.ast, (n, parents) => {
    if (n.type !== "StringLiteral" && !(n.type === "TemplateLiteral" && n.expressions.length === 0)) return;
    const value = n.type === "StringLiteral" ? n.value : (n.quasis[0]!.value.cooked ?? "");
    if (!value.startsWith("/")) return;
    const inMatcher = parents.some((p) => p.type === "ObjectProperty" && chain(p.key as Node) === "matcher");
    if (inMatcher) matchers.push(value);
    // Where people are sent is not a list of protected paths.
    else if (!parents.some((p) => p.type === "NewExpression" || (p.type === "CallExpression" && /redirect$/.test(chain(p)))) && !/^\/(log-?in|sign-?in|sign-?up|auth|$)/.test(value)) listed.push(value);
  });

  const inMatcher = (path: string) => !matchers.length || matchers.some((x) => matcherToRegExp(x)?.test(path) ?? false);
  const inList = (path: string) =>
    listed.some((x) => {
      const bare = x.replace(/\(\.\*\)|\/?:\w+\*|\*+$/g, "").replace(/\/$/, "");
      return bare === "" ? false : path === bare || path.startsWith(bare + "/") || (x.endsWith("(.*)") && path.startsWith(bare));
    });
  const listIsPublic = /public|unprotected|open(Routes|Paths)|allow(ed)?(Routes|Paths)|isAuthRoute|authRoutes/i.test([text, ...helpers.map((h) => h.text)].join("\n"));
  return {
    root: file.replace(/(src\/)?(middleware|proxy)\.[a-z]+$/, ""),
    limits: signals.has("limits"),
    covers: (path) => protects && inMatcher(path) && (!listed.length || (listIsPublic ? !inList(path) : inList(path))),
  };
}

/* ---------- Finding routes ---------- */

function nextRoutes(project: Project): Route[] {
  const routes: Route[] = [];
  const files = [...project.files.keys()].filter((f) => isScript(f) && !isTestPath(f));
  const guards = files.filter((f) => /(^|\/)(src\/)?(middleware|proxy)\.[jt]s$/.test(f)).map((f) => readMiddleware(project, f)).filter((g) => g !== null);

  for (const file of files) {
    const api = /^(.*?)(?:src\/)?app\/(?:(.*)\/)?route\.[jt]sx?$/.exec(file);
    const pagesApi = /^(.*?)(?:src\/)?pages\/(api\/.*)\.[jt]sx?$/.exec(file);
    const page = /^(.*?)(?:src\/)?app\/(?:(.*)\/)?page\.[jt]sx?$/.exec(file);
    const match = api ?? pagesApi ?? page;

    const context = (path: string, root: string) => {
      const here = guards.filter((g) => g.root === root || g.root === "");
      return { guarded: here.some((g) => g.covers(path)), limited: here.some((g) => g.limits) };
    };

    if (match) {
      const m = project.module(file);
      if (!m) continue;
      const path = routePath(match[2] ?? "");
      const ctx = context(path, match[1]!);
      if (api) {
        for (const method of METHODS) {
          const handler = project.exported(m, method);
          if (handler) routes.push({ kind: "api", method, path, file: handler.module.path, line: lineOf(handler.node), signals: collect(project, handler.module, handler.node), ...ctx });
        }
      } else if (pagesApi) {
        const handler = project.exported(m, "default");
        if (handler) routes.push({ kind: "api", method: "ANY", path, file: handler.module.path, line: lineOf(handler.node), signals: collect(project, handler.module, handler.node), ...ctx });
      } else if (PRIVATE_PAGE.test(path)) {
        const own = project.exported(m, "default");
        if (!own) continue;
        const signals = collect(project, own.module, own.node);
        // A layout above the page may do the check.
        const parts = file.split("/").slice(0, -1);
        for (let i = parts.length; i > 0 && !signals.has("auth"); i--) {
          for (const ext of ["tsx", "jsx", "ts", "js"]) {
            const layout = project.module([...parts.slice(0, i), `layout.${ext}`].join("/"));
            const node = layout && project.exported(layout, "default");
            if (node && collect(project, node.module, node.node).has("auth")) signals.add("auth");
          }
        }
        routes.push({ kind: "page", method: "", path, file, line: lineOf(own.node), signals, ...ctx });
      }
    }

    // Server actions are public endpoints too, even though they look like plain functions.
    if (project.files.get(file)!.includes("use server")) {
      const m = project.module(file);
      if (!m) continue;
      const add = (name: string, node: Node, module: Module) =>
        routes.push({ kind: "action", method: "", path: name, file: module.path, line: lineOf(node), signals: collect(project, module, node), guarded: false, limited: false });
      if (m.directives.includes("use server")) {
        for (const name of m.exports.keys()) {
          const target = project.exported(m, name);
          if (!target) continue;
          const node = unwrap(target.node);
          if (isFunction(node) || node.type === "CallExpression") add(name === "default" ? "default action" : name, node, target.module);
        }
      } else {
        for (const [name, node] of m.defs) {
          const body = isFunction(node) && "body" in node ? node.body : null;
          if (body && typeof body === "object" && "directives" in body && (body.directives as { value: { value: string } }[]).some((d) => d.value.value === "use server")) add(name, node, m);
        }
      }
    }
  }
  return routes;
}

const SERVER_LIBS = /^(express|fastify|hono|koa-router|@koa\/router|express-promise-router)$/;

function serverRoutes(project: Project): Route[] {
  interface Use {
    owner: string;
    prefix: string;
    signals: Signals;
    pos: number;
    mounts: string[];
  }
  const uses: Use[] = [];
  const found: { owner: string; pos: number; route: Route }[] = [];
  const routers = new Map<string, Set<string>>();
  const modules: Module[] = [];

  for (const file of project.files.keys()) {
    if (!isScript(file) || isTestPath(file) || !/express|fastify|hono|koa/i.test(project.files.get(file)!)) continue;
    const m = project.module(file);
    if (!m) continue;
    const names = new Set<string>();
    for (const [name, def] of m.defs) {
      const root = chain(def).split(".")[0]!;
      const init = unwrap(def);
      if (root === "require" && /\.Router$/.test(chain(def)) && /require\(["'](express|@koa\/router)["']\)/.test(m.text)) names.add(name);
      else if ((init.type === "CallExpression" || init.type === "NewExpression") && SERVER_LIBS.test(m.imports.get(root)?.spec ?? "") && /^(\w+)(\.(Router|basePath))*$/.test(chain(def))) names.add(name);
    }
    if (names.size) {
      routers.set(file, names);
      modules.push(m);
    }
  }

  for (const m of modules) {
    const names = routers.get(m.path)!;
    const calls: { call: CallExpression; owner: string; verb: string }[] = [];
    walk(m.ast, (n) => {
      if (n.type !== "CallExpression" || n.callee.type !== "MemberExpression" || n.callee.object.type !== "Identifier" || !names.has(n.callee.object.name)) return;
      calls.push({ call: n, owner: `${m.path}#${n.callee.object.name}`, verb: chain(n.callee).split(".")[1] ?? "" });
    });

    for (const { call, owner, verb } of calls) {
      const args = call.arguments as Node[];
      const first = args[0];
      const path = first?.type === "StringLiteral" ? first.value : null;
      const handlers = args.slice(path === null ? 0 : 1).flatMap((a) => (a.type === "ArrayExpression" ? (a.elements.filter(Boolean) as Node[]) : [a]));

      if (/^(use|addHook|register|route)$/.test(verb)) {
        const signals: Signals = new Set();
        const mounts: string[] = [];
        for (const h of handlers) {
          const inner = unwrap(h);
          const name = requireOrName(inner);
          const imported = name ? m.imports.get(name) : undefined;
          const file = imported ? project.resolve(m.path, imported.spec) : inner.type === "CallExpression" && chain(inner) === "require" && inner.arguments[0]?.type === "StringLiteral" ? project.resolve(m.path, inner.arguments[0].value) : null;
          if (file && routers.has(file)) mounts.push(...[...routers.get(file)!].map((r) => `${file}#${r}`));
          else if (name && names.has(name)) mounts.push(`${m.path}#${name}`);
          else if (!/rout(er|es)$/i.test(name ?? "")) for (const s of collect(project, m, h, { names: true })) signals.add(s);
        }
        uses.push({ owner, prefix: (path ?? "").replace(/\/?\*$/, ""), signals, pos: call.start ?? 0, mounts });
      } else if (/^(get|post|put|patch|delete|all)$/.test(verb) && path !== null && handlers.length) {
        const signals: Signals = new Set();
        for (const h of handlers) for (const s of collect(project, m, h, { names: true })) signals.add(s);
        found.push({
          owner,
          pos: call.start ?? 0,
          route: { kind: "api", method: verb === "all" ? "ANY" : verb.toUpperCase(), path, file: m.path, line: lineOf(call), signals, guarded: false, limited: false },
        });
      }
    }
  }

  /** Everything that runs before `owner` at `pos`, including on the routers it is mounted on. */
  const inherited = (owner: string, path: string, pos: number, seen: Set<string>): { signals: Signals; prefix: string } => {
    const signals: Signals = new Set();
    let prefix = "";
    if (seen.has(owner)) return { signals, prefix };
    seen.add(owner);
    for (const u of uses) {
      const applies = !u.prefix || path === u.prefix || path.startsWith(u.prefix.replace(/\/$/, "") + "/");
      if (u.owner === owner && u.pos < pos && applies && !u.mounts.length) for (const s of u.signals) signals.add(s);
      if (u.mounts.includes(owner)) {
        const above = inherited(u.owner, u.prefix, u.pos, seen);
        prefix = above.prefix + u.prefix.replace(/\/$/, "");
        for (const s of [...above.signals, ...u.signals]) signals.add(s);
      }
    }
    return { signals, prefix };
  };

  return found.map(({ owner, pos, route }) => {
    const above = inherited(owner, route.path, pos, new Set());
    return { ...route, path: (above.prefix + route.path).replace(/(.)\/$/, "$1") || "/", guarded: above.signals.has("auth"), limited: above.signals.has("limits") };
  });
}

const requireOrName = (n: Node): string | null => (n.type === "Identifier" ? n.name : null);

/** Supabase checks the login on edge functions unless config.toml switches that off. */
function edgeFunctions(project: Project): Route[] {
  const routes: Route[] = [];
  for (const file of project.files.keys()) {
    const match = /^(.*?)supabase\/functions\/([^/_][^/]*)\/index\.[jt]sx?$/.exec(file);
    const m = match ? project.module(file) : null;
    if (!match || !m) continue;
    const config = project.files.get(`${match[1]}supabase/config.toml`) ?? "";
    const section = config.split(/^\s*\[/m).find((s) => s.startsWith(`functions.${match[2]}]`) || s.startsWith(`functions."${match[2]}"]`)) ?? "";
    const signals = collect(project, m, m.ast);
    routes.push({ kind: "api", method: "POST", path: `/functions/${match[2]}`, file, line: 1, signals, guarded: !/^\s*verify_jwt\s*=\s*false/m.test(section), limited: false });
  }
  return routes;
}

/* ---------- Judging them ---------- */

export function checkRoutes(project: Project): { login: Hit[]; input: Hit[]; routes: number } {
  const routes = [...nextRoutes(project), ...serverRoutes(project), ...edgeFunctions(project)];
  const login: Hit[] = [];
  const input: Hit[] = [];

  for (const r of routes) {
    const s = r.signals;
    const label = r.kind === "page" ? `Page ${r.path}` : r.kind === "action" ? `Server action ${r.path}` : `${r.method === "ANY" ? "" : r.method + " "}${r.path}`;
    const at = { file: r.file, line: r.line, label };
    const name = r.path.replace(/([a-z])([A-Z])/g, "$1-$2");
    const authed = r.guarded || s.has("auth");
    const limited = r.limited || s.has("limits");
    const touchesDb = s.has("dbRead") || s.has("dbWrite");
    const isPublic = PUBLIC.test(name) || (LOGIN.test(name) && r.kind !== "page");

    if (r.kind === "page") {
      if (!authed) login.push({ rule: ADMIN.test(r.path) ? "admin-open" : "page-open", ...at });
      continue;
    }

    const changes = s.has("dbWrite");
    if (WEBHOOK.test(name)) {
      if (!s.has("signature") && !authed && (touchesDb || s.has("sends"))) login.push({ rule: "webhook-open", ...at });
      continue;
    }
    if (!authed) {
      if (ADMIN.test(name) && (touchesDb || s.size > 0)) login.push({ rule: "admin-open", ...at });
      else if (!isPublic && changes) login.push({ rule: "write-open", ...at });
      // Reads through an ordinary Supabase client are judged by the table rules instead.
      else if (!isPublic && s.has("dbRead") && s.has("dbUnguarded")) login.push({ rule: "read-open", ...at });
    }

    const takesInput = s.has("readsBody") || r.kind === "action";
    if (s.has("passthrough") && !s.has("validates")) input.push({ rule: "body-passthrough", ...at });
    else if (takesInput && changes && !s.has("validates")) input.push({ rule: "input-unchecked", ...at });

    if (!limited) {
      if (s.has("password") || (LOGIN.test(name) && r.method !== "GET" && (touchesDb || s.has("sends")))) input.push({ rule: "limit-login", ...at });
      else if (s.has("ai") || s.has("sends")) input.push({ rule: "limit-cost", ...at });
      else if (!authed && changes && r.method !== "GET") input.push({ rule: "limit-public", ...at });
    }
  }

  for (const file of project.files.keys()) {
    if (!isScript(file) || isTestPath(file) || /(^|\/)(scripts?|migrations?|seeds?)\//.test(file) || /\.config\.[a-z]+$/.test(file)) continue;
    // Built bundles are not the person's own code.
    const text = project.files.get(file)!;
    if (text.length > 5000 && text.length / text.split("\n").length > 400) continue;
    const m = /select|insert|update|delete/i.test(text) ? project.module(file) : null;
    if (m) for (const h of gluedSql(m)) input.push({ rule: "sql-injection", file, line: h.line, label: "A value is joined into the text of a database command" });
  }
  return { login, input, routes: routes.length };
}
