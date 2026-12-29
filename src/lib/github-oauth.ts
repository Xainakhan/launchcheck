import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import type { authConfig } from "./env";
import { GITHUB_API, GITHUB_JSON, GITHUB_SITE, USER_AGENT } from "./github-endpoints";
import { AppPath } from "./paths";
import { SECOND_MS } from "./time";

type AuthConfig = NonNullable<ReturnType<typeof authConfig>>;

const STATE_BYTES = 24;
const VERIFIER_BYTES = 48;
const EXCHANGE_TIMEOUT_MS = 15 * SECOND_MS;
const REVOKE_TIMEOUT_MS = 5 * SECOND_MS;

const Token = z.object({ access_token: z.string().min(1) });

const callbackUrl = (base: string) => `${base}${AppPath.Callback}`;

/** Random values that tie the answer from GitHub to the browser that asked. */
export const newFlow = () => ({
  state: randomBytes(STATE_BYTES).toString("base64url"),
  verifier: randomBytes(VERIFIER_BYTES).toString("base64url"),
});

export function authorizeUrl(config: AuthConfig, base: string, flow: ReturnType<typeof newFlow>): URL {
  const url = new URL(`${GITHUB_SITE}/login/oauth/authorize`);
  // No scope: public information only, plus whatever repos the person shares with our GitHub App.
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: callbackUrl(base),
    state: flow.state,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return url;
}

export async function exchangeCode(config: AuthConfig, base: string, code: string, verifier: string): Promise<string> {
  const response = await fetch(`${GITHUB_SITE}/login/oauth/access_token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, code, redirect_uri: callbackUrl(base), code_verifier: verifier }),
    cache: "no-store",
    signal: AbortSignal.timeout(EXCHANGE_TIMEOUT_MS),
  });
  return Token.parse(await response.json()).access_token;
}

/** Switches the GitHub access off, so a copied cookie is worthless after signing out. */
export async function revokeToken(config: AuthConfig, token: string): Promise<void> {
  const credentials = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  await fetch(`${GITHUB_API}/applications/${encodeURIComponent(config.clientId)}/token`, {
    method: "DELETE",
    headers: { Authorization: `Basic ${credentials}`, Accept: GITHUB_JSON, "User-Agent": USER_AGENT },
    body: JSON.stringify({ access_token: token }),
    signal: AbortSignal.timeout(REVOKE_TIMEOUT_MS),
  }).catch(() => console.warn("Could not revoke a GitHub token"));
}
