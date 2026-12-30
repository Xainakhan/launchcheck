import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { appUrl, authConfig } from "@/lib/env";
import { getViewer } from "@/lib/github-api";
import { exchangeCode } from "@/lib/github-oauth";
import { AppPath, withRepo } from "@/lib/paths";
import { clientIp, RULES, secondsToWait } from "@/lib/rate-limit";
import { saveSession, takeFlow } from "@/lib/session";
import { SignInProblem, signInProblemUrl } from "@/lib/sign-in-problem";

const MAX_PARAM_LENGTH = 200;
const Param = z.string().min(1).max(MAX_PARAM_LENGTH);
const Query = z.object({ code: Param, state: Param });

const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  const failed = NextResponse.redirect(signInProblemUrl(base, SignInProblem.Unfinished));
  const config = authConfig();
  const flow = await takeFlow();
  const query = Query.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!config || !flow || !query.success || !same(query.data.state, flow.state)) return failed;
  if (await secondsToWait(RULES.signIn, clientIp(request.headers))) return NextResponse.redirect(signInProblemUrl(base, SignInProblem.Busy));

  try {
    const token = await exchangeCode(config, base, query.data.code, flow.verifier);
    const viewer = await getViewer(token);
    await saveSession({ ...viewer, token });
    return NextResponse.redirect(flow.repo ? `${base}${withRepo(AppPath.Home, flow.repo)}` : base);
  } catch {
    return failed;
  }
}
