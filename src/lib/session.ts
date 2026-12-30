import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig } from "./env";
import { seal, SealPurpose, unseal } from "./seal";
import { HOUR_SECONDS, MINUTE_SECONDS, SECOND_MS } from "./time";

const secure = process.env.NODE_ENV === "production";
const SESSION = secure ? "__Host-session" : "session";
const FLOW = secure ? "__Host-login" : "login";
const SESSION_SECONDS = 8 * HOUR_SECONDS;
const FLOW_SECONDS = 10 * MINUTE_SECONDS;

const Session = z.object({ id: z.number(), login: z.string(), token: z.string(), expires: z.number() });
const Flow = z.object({ state: z.string(), verifier: z.string(), repo: z.string().optional(), expires: z.number() });
export type Session = z.infer<typeof Session>;
type Flow = z.infer<typeof Flow>;

const options = (maxAge: number) => ({ httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge });

async function save(name: string, purpose: SealPurpose, value: object, maxAge: number) {
  const config = authConfig();
  if (!config) throw new Error("Sign-in is not set up");
  (await cookies()).set(name, seal({ ...value, expires: Date.now() + maxAge * SECOND_MS }, config.secret, purpose), options(maxAge));
}

async function load<T extends { expires: number }>(name: string, purpose: SealPurpose, schema: z.ZodType<T>): Promise<T | null> {
  const config = authConfig();
  const raw = (await cookies()).get(name)?.value;
  if (!config || !raw) return null;
  const parsed = schema.safeParse(unseal(raw, config.secret, purpose));
  return parsed.success && parsed.data.expires > Date.now() ? parsed.data : null;
}

export const saveSession = (s: Omit<Session, "expires">) => save(SESSION, SealPurpose.Session, s, SESSION_SECONDS);
export const getSession = () => load(SESSION, SealPurpose.Session, Session);
export const clearSession = async () => void (await cookies()).set(SESSION, "", options(0));

export const saveFlow = (f: Omit<Flow, "expires">) => save(FLOW, SealPurpose.Login, f, FLOW_SECONDS);
/** A sign-in attempt can be finished once. */
export async function takeFlow() {
  const flow = await load(FLOW, SealPurpose.Login, Flow);
  (await cookies()).set(FLOW, "", options(0));
  return flow;
}
