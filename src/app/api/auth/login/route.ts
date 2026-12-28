import { createHash, randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { appUrl, authConfig } from "@/lib/env";
import { clientIp, RULES, secondsToWait } from "@/lib/rate-limit";
import { saveFlow } from "@/lib/session";

export async function GET(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  const config = authConfig();
  if (!config) return NextResponse.redirect(`${base}/?problem=setup`);
  if (await secondsToWait(RULES.signIn, clientIp(request.headers))) return NextResponse.redirect(`${base}/?problem=busy`);

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  await saveFlow({ state, verifier });

  const url = new URL("https://github.com/login/oauth/authorize");
  // No scope: GitHub then gives access to public information only.
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: `${base}/api/auth/callback`,
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
  }).toString();
  return NextResponse.redirect(url);
}
