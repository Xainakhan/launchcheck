import type { NextRequest } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/env";
import { explainForApp } from "@/lib/explain";
import { UserError } from "@/lib/github-api";
import { downloadRepo } from "@/lib/github-archive";
import { findOwnRepo } from "@/lib/github-repos";
import { HttpStatus } from "@/lib/http";
import { RULES, secondsToWait } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/same-origin";
import { ScanEventType, ScanStep, type ScanEvent } from "@/lib/scan-events";
import { getSession } from "@/lib/session";
import { MINUTE_SECONDS } from "@/lib/time";
import { scan } from "@/scanner";

/** Next.js reads this from the file itself, so it has to be a plain number of seconds. */
export const maxDuration = 180;

const MAX_BODY_BYTES = 1_000;
const MAX_REPO_LENGTH = 140;
const REPO_NAME = /^[A-Za-z0-9-]{1,39}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
const Body = z.object({ repo: z.string().max(MAX_REPO_LENGTH).regex(REPO_NAME), sharePrivateCode: z.boolean() }).strict();
type Body = z.infer<typeof Body>;

const STREAM_HEADERS = { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" };

type Send = (event: ScanEvent) => void;

const refuse = (status: HttpStatus, message: string, headers?: HeadersInit) =>
  Response.json({ type: ScanEventType.Error, message, signIn: status === HttpStatus.Unauthorized } satisfies ScanEvent, { status, headers });

async function runScan({ repo: repoName, sharePrivateCode }: Body, token: string, signal: AbortSignal, send: Send): Promise<void> {
  send({ type: ScanEventType.Step, step: ScanStep.Download });
  const repo = await findOwnRepo(repoName, token);
  const files = await downloadRepo(repo, token, signal);
  try {
    if (!files.size) throw new UserError("This repo has no code files that we can read.");
    send({ type: ScanEventType.Step, step: ScanStep.Check });
    const checked = scan(files);
    send({ type: ScanEventType.Step, step: ScanStep.Explain });
    // Private code goes to the AI only when the person said yes to it.
    const mayExplain = !repo.private || sharePrivateCode;
    const { report, tailored } = mayExplain ? await explainForApp(checked, files, signal) : { report: checked, tailored: false };
    send({ type: ScanEventType.Done, report, repo: repo.full_name, branch: repo.default_branch, tailored });
  } finally {
    files.clear();
  }
}

function toErrorEvent(error: unknown): ScanEvent {
  if (error instanceof UserError) return { type: ScanEventType.Error, message: error.message, signIn: error.status === HttpStatus.Unauthorized };
  console.error("Scan failed:", error instanceof Error ? error.name : "unknown");
  return { type: ScanEventType.Error, message: "Something went wrong on our side. Try again in a minute." };
}

/** Sends one line of JSON per event while `run` works, and stops when the person leaves. */
function eventStream(requestSignal: AbortSignal, run: (signal: AbortSignal, send: Send) => Promise<void>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  const abort = new AbortController();
  const signal = AbortSignal.any([requestSignal, abort.signal]);
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      const send: Send = (event) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        await run(signal, send);
      } catch (error) {
        send(toErrorEvent(error));
      }
      if (!signal.aborted) controller.close();
    },
    cancel: () => abort.abort(),
  });
}

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request, appUrl(request.nextUrl.origin))) return refuse(HttpStatus.Forbidden, "This request did not come from our site.");
  const session = await getSession();
  if (!session) return refuse(HttpStatus.Unauthorized, "Please sign in with GitHub first.");
  if (Number(request.headers.get("content-length") ?? Infinity) > MAX_BODY_BYTES) return refuse(HttpStatus.TooLarge, "That request is too large.");
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return refuse(HttpStatus.BadRequest, "That does not look like a GitHub repo.");
  const wait = await secondsToWait(RULES.scan, String(session.id));
  if (wait) return refuse(HttpStatus.TooManyRequests, `You have checked a lot of repos. Try again in ${Math.ceil(wait / MINUTE_SECONDS)} min.`, { "Retry-After": String(wait) });

  const stream = eventStream(request.signal, (signal, send) => runScan(body.data, session.token, signal, send));
  return new Response(stream, { headers: STREAM_HEADERS });
}
