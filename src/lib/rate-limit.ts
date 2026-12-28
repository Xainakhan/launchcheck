import "server-only";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import { redisConfig } from "./env";

interface Rule {
  name: string;
  max: number;
  minutes: number;
}
export const RULES = {
  scan: { name: "scan", max: 10, minutes: 60 },
  signIn: { name: "sign-in", max: 20, minutes: 15 },
} satisfies Record<string, Rule>;

const shared = new Map<string, Ratelimit>();
const local = new Map<string, number[]>();

/**
 * Returns the seconds to wait, or 0 when the call may go ahead. Counts are kept
 * in Redis when it is set up. Otherwise they live in memory, which is only
 * reliable when a single server is running.
 */
export async function secondsToWait(rule: Rule, who: string): Promise<number> {
  const config = redisConfig();
  if (config) {
    let limiter = shared.get(rule.name);
    if (!limiter) {
      limiter = new Ratelimit({ redis: new Redis(config), limiter: Ratelimit.slidingWindow(rule.max, `${rule.minutes} m`), prefix: `launchcheck:${rule.name}` });
      shared.set(rule.name, limiter);
    }
    const { success, reset } = await limiter.limit(who);
    return success ? 0 : Math.max(1, Math.ceil((reset - Date.now()) / 1000));
  }

  const now = Date.now();
  const windowMs = rule.minutes * 60_000;
  const key = `${rule.name}:${who}`;
  if (local.size > 10_000) for (const [k, times] of local) if ((times.at(-1) ?? 0) < now - 3_600_000) local.delete(k);
  const recent = (local.get(key) ?? []).filter((t) => t > now - windowMs);
  if (recent.length >= rule.max) return Math.ceil((recent[0]! + windowMs - now) / 1000);
  local.set(key, [...recent, now]);
  return 0;
}

/** Vercel sets x-real-ip itself. Elsewhere, make sure your proxy overwrites it. */
export const clientIp = (headers: Headers) => headers.get("x-real-ip") ?? "unknown";
