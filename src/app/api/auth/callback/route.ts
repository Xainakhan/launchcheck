import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { appUrl, authConfig } from "@/lib/env";
import { getViewer } from "@/lib/github";
import { clientIp, RULES, secondsToWait } from "@/lib/rate-limit";
import { saveSession, takeFlow } from "@/lib/session";

const Query = z.object({ code: z.string().min(1).max(200), state: z.string().min(1).max(200) });
const Token = z.object({ access_token: z.string().min(1) });

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  const failed = NextResponse.redirect(`${base}/?problem=signin`);
  const config = authConfig();
  const flow = await takeFlow();
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!config || !flow || !query.success || !same(query.data.state, flow.state)) return failed;
  if (await secondsToWait(RULES.signIn, clientIp(request.headers))) return NextResponse.redirect(`${base}/?problem=busy`);

  try {
    const response = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: config.clientId, client_secret: config.clientSecret, code: query.data.code, redirect_uri: `${base}/api/auth/callback`, code_verifier: flow.verifier }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const { access_token: token } = Token.parse(await response.json());
    const viewer = await getViewer(token);
    await saveSession({ ...viewer, token });
    return NextResponse.redirect(base);
  } catch {
    return failed;
  }
}
