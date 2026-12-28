import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { authConfig } from "./env";
import { seal, unseal } from "./seal";

const secure = process.env.NODE_ENV === "production";
const SESSION = secure ? "__Host-session" : "session";
const FLOW = secure ? "__Host-login" : "login";
const HOURS_8 = 8 * 60 * 60;

const Session = z.object({ id: z.number(), login: z.string(), token: z.string(), expires: z.number() });
const Flow = z.object({ state: z.string(), verifier: z.string(), expires: z.number() });
export type Session = z.infer<typeof Session>;

const options = (maxAge: number) => ({ httpOnly: true, secure, sameSite: "lax" as const, path: "/", maxAge });

async function save(name: string, purpose: string, value: object, maxAge: number) {
  const config = authConfig();
  if (!config) throw new Error("Sign-in is not set up");
  (await cookies()).set(name, seal({ ...value, expires: Date.now() + maxAge * 1000 }, config.secret, purpose), options(maxAge));
}

async function load<T extends { expires: number }>(name: string, purpose: string, schema: z.ZodType<T>): Promise<T | null> {
  const config = authConfig();
  const raw = (await cookies()).get(name)?.value;
  if (!config || !raw) return null;
  const parsed = schema.safeParse(unseal(raw, config.secret, purpose));
  return parsed.success && parsed.data.expires > Date.now() ? parsed.data : null;
}

export const saveSession = (s: Omit<Session, "expires">) => save(SESSION, "session", s, HOURS_8);
export const getSession = () => load(SESSION, "session", Session);
export const clearSession = async () => void (await cookies()).set(SESSION, "", options(0));

export const saveFlow = (f: { state: string; verifier: string }) => save(FLOW, "login", f, 600);
/** A sign-in attempt can be finished once. */
export async function takeFlow() {
  const flow = await load(FLOW, "login", Flow);
  (await cookies()).set(FLOW, "", options(0));
  return flow;
}
