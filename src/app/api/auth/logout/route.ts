import { NextResponse, type NextRequest } from "next/server";
import { appUrl, authConfig } from "@/lib/env";
import { revokeToken } from "@/lib/github-oauth";
import { HttpStatus } from "@/lib/http";
import { isSameOrigin } from "@/lib/same-origin";
import { clearSession, getSession } from "@/lib/session";

export async function POST(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  if (!isSameOrigin(request, base)) return new NextResponse(null, { status: HttpStatus.Forbidden });
  const session = await getSession();
  const config = authConfig();
  await clearSession();
  if (session && config) await revokeToken(config, session.token);
  return NextResponse.redirect(base, HttpStatus.SeeOther);
}
