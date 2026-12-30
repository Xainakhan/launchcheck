import { NextResponse, type NextRequest } from "next/server";
import { appUrl, authConfig } from "@/lib/env";
import { authorizeUrl, newFlow } from "@/lib/github-oauth";
import { AppParam } from "@/lib/paths";
import { clientIp, RULES, secondsToWait } from "@/lib/rate-limit";
import { parseRepoName } from "@/lib/repo-name";
import { saveFlow } from "@/lib/session";
import { SignInProblem, signInProblemUrl } from "@/lib/sign-in-problem";

export async function GET(request: NextRequest) {
  const base = appUrl(request.nextUrl.origin);
  const config = authConfig();
  if (!config) return NextResponse.redirect(signInProblemUrl(base, SignInProblem.NotSetUp));
  if (await secondsToWait(RULES.signIn, clientIp(request.headers))) return NextResponse.redirect(signInProblemUrl(base, SignInProblem.Busy));

  const flow = newFlow();
  const repo = parseRepoName(request.nextUrl.searchParams.get(AppParam.Repo)) ?? undefined;
  await saveFlow({ ...flow, repo });
  return NextResponse.redirect(authorizeUrl(config, base, flow));
}
