import { NextResponse, type NextRequest } from "next/server";
import { appUrl, authConfig } from "@/lib/env";
import { isSameOrigin } from "@/lib/same-origin";
import { clearSession, getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  if (!isSameOrigin(request, base)) return new NextResponse(null, { status: 403 });
  const session = await getSession();
  const config = authConfig();
  await clearSession();
  if (session && config) {
    // Switch the GitHub access off as well, so a copied cookie is worthless.
    await fetch(`https://api.github.com/applications/${encodeURIComponent(config.clientId)}/token`, {
      method: "DELETE",
      headers: { Authorization: `Basic ${Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64")}`, Accept: "application/vnd.github+json", "User-Agent": "launchcheck" },
      body: JSON.stringify({ access_token: session.token }),
      signal: AbortSignal.timeout(5_000),
    }).catch(() => console.warn("Could not revoke a GitHub token"));
  }
  return NextResponse.redirect(base, 303);
}
