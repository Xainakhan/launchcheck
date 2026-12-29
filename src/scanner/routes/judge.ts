import { Signal } from "../signals";
import { RuleId, type Hit } from "../types";
import { HttpMethod, RouteKind, type Route } from "./types";

const ADMIN = /(^|[/_-])(admin|internal|superuser|backoffice)([/_-]|$)/i;
const LOGIN = /(^|[/_-])(log-?in|sign-?in|sign-?up|register|forgot(-?password)?|reset(-?password)?|verify(-?(otp|code|email))?|otp|magic-?link|token)([/_-]|$)/i;
const PUBLIC =
  /(^|[/_-])(auth|log-?in|log-?out|sign-?(in|up|out)|register|forgot|reset|verify|otp|magic-?link|callback|nextauth|health|healthz|ping|status|contact|newsletter|subscribe|waitlist|feedback|og|sitemap|robots|rss|feed|public|csrf|unsubscribe)([/_.-]|$)/i;
const WEBHOOK = /web-?hooks?([/_-]|$)/i;

/** What the rules need to know about a route, worked out once. */
interface Facts {
  route: Route;
  /** The path with camelCase split up, so that `resetPassword` reads as `reset-Password`. */
  name: string;
  authed: boolean;
  limited: boolean;
  touchesDb: boolean;
  changesDb: boolean;
  sends: boolean;
}

function factsOf(route: Route): Facts {
  const { signals } = route;
  const changesDb = signals.has(Signal.DbWrite);
  return {
    route,
    name: route.path.replace(/([a-z])([A-Z])/g, "$1-$2"),
    authed: route.guarded || signals.has(Signal.Auth),
    limited: route.limited || signals.has(Signal.Limits),
    touchesDb: changesDb || signals.has(Signal.DbRead),
    changesDb,
    sends: signals.has(Signal.Sends),
  };
}

function pageRule({ route, authed }: Facts): RuleId | null {
  if (authed) return null;
  return ADMIN.test(route.path) ? RuleId.AdminOpen : RuleId.PageOpen;
}

function webhookRule({ route, authed, touchesDb, sends }: Facts): RuleId | null {
  if (authed || route.signals.has(Signal.Signature)) return null;
  return touchesDb || sends ? RuleId.WebhookOpen : null;
}

function loginRule({ route, name, authed, touchesDb, changesDb }: Facts): RuleId | null {
  if (authed) return null;
  const { signals } = route;
  if (ADMIN.test(name) && (touchesDb || signals.size > 0)) return RuleId.AdminOpen;
  if (PUBLIC.test(name) || LOGIN.test(name)) return null;
  if (changesDb) return RuleId.WriteOpen;
  // Reads through an ordinary Supabase client are judged by the table rules instead.
  return signals.has(Signal.DbRead) && signals.has(Signal.DbUnguarded) ? RuleId.ReadOpen : null;
}

function validationRule({ route, changesDb }: Facts): RuleId | null {
  const { signals, kind } = route;
  if (signals.has(Signal.Validates)) return null;
  if (signals.has(Signal.Passthrough)) return RuleId.BodyPassthrough;
  const takesInput = signals.has(Signal.ReadsBody) || kind === RouteKind.Action;
  return takesInput && changesDb ? RuleId.InputUnchecked : null;
}

function limitRule({ route, name, authed, limited, touchesDb, changesDb, sends }: Facts): RuleId | null {
  if (limited) return null;
  const { signals, method } = route;
  const reads = method === HttpMethod.Get;
  if (signals.has(Signal.Password) || (LOGIN.test(name) && !reads && (touchesDb || sends))) return RuleId.LimitLogin;
  if (signals.has(Signal.Ai) || sends) return RuleId.LimitCost;
  return !authed && changesDb && !reads ? RuleId.LimitPublic : null;
}

type Rule = (facts: Facts) => RuleId | null;

function rulesFor({ route, name }: Facts): Rule[] {
  if (route.kind === RouteKind.Page) return [pageRule];
  if (WEBHOOK.test(name)) return [webhookRule];
  return [loginRule, validationRule, limitRule];
}

function labelOf({ kind, method, path }: Route): string {
  if (kind === RouteKind.Page) return `Page ${path}`;
  if (kind === RouteKind.Action) return `Server action ${path}`;
  return method === null || method === HttpMethod.Any ? path : `${method} ${path}`;
}

export function judge(routes: Route[]): Hit[] {
  return routes.flatMap((route) => {
    const facts = factsOf(route);
    const place = { file: route.file, line: route.line, label: labelOf(route) };
    return rulesFor(facts)
      .map((rule) => rule(facts))
      .filter((rule) => rule !== null)
      .map((rule) => ({ rule, ...place }));
  });
}
