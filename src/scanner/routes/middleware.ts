import type { Node } from "@babel/types";
import { chain, walk, type Project } from "../code";
import { collect, Signal } from "../signals";

const MAX_MATCHER_LENGTH = 500;

export interface Guard {
  root: string;
  covers: (path: string) => boolean;
  limits: boolean;
}

function matcherToRegExp(matcher: string): RegExp | null {
  try {
    const source = matcher.replace(/\/:\w+\*/g, "(?:/.*)?").replace(/\/:\w+\+/g, "/.+").replace(/\/:\w+\?/g, "(?:/[^/]+)?").replace(/:\w+(?=\()/g, "").replace(/:\w+/g, "[^/]+");
    return source.length > MAX_MATCHER_LENGTH ? null : new RegExp(`^${source}/?$`);
  } catch {
    return null;
  }
}

/** Reads which paths a middleware file covers. Calling an auth library there is not enough: it has to turn people away. */
export function readMiddleware(project: Project, file: string): Guard | null {
  const m = project.module(file);
  if (!m) return null;
  const signals = collect(project, m, m.ast);
  const text = m.text;
  const wholesale =
    /export\s*\{[^}]*\bauth\s+as\s+(middleware|proxy|default)|export\s*\{\s*default[^}]*\}\s*from\s*["']next-auth\/middleware/.test(text) || /export\s+default\s+(withAuth|auth)\b/.test(text);
  const protects = wholesale || (signals.has(Signal.Auth) && signals.has(Signal.Rejects));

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
    limits: signals.has(Signal.Limits),
    covers: (path) => protects && inMatcher(path) && (!listed.length || (listIsPublic ? !inList(path) : inList(path))),
  };
}
