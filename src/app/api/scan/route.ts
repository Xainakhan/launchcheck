import type { NextRequest } from "next/server";
import { z } from "zod";
import { appUrl } from "@/lib/env";
import { explainForApp } from "@/lib/explain";
import { downloadRepo, getOwnPublicRepo, UserError } from "@/lib/github";
import { RULES, secondsToWait } from "@/lib/rate-limit";
import { isSameOrigin } from "@/lib/same-origin";
import type { ScanEvent } from "@/lib/scan-events";
import { getSession } from "@/lib/session";
import { scan } from "@/scanner";

export const maxDuration = 180;

const Body = z.object({ repo: z.string().max(140).regex(/^[A-Za-z0-9-]{1,39}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/) }).strict();

const refuse = (status: number, message: string, headers?: HeadersInit) => Response.json({ type: "error", message, signIn: status === 401 } satisfies ScanEvent, { status, headers });

export async function POST(request: NextRequest) {
  if (!isSameOrigin(request, appUrl(request.nextUrl.origin))) return refuse(403, "This request did not come from our site.");
  const session = await getSession();
  if (!session) return refuse(401, "Please sign in with GitHub first.");
  if (Number(request.headers.get("content-length") ?? Infinity) > 1_000) return refuse(413, "That request is too large.");
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return refuse(400, "That does not look like a GitHub repo.");
  const wait = await secondsToWait(RULES.scan, String(session.id));
  if (wait) return refuse(429, `You have checked a lot of repos. Try again in ${Math.ceil(wait / 60)} min.`, { "Retry-After": String(wait) });

  const encoder = new TextEncoder();
  const abort = new AbortController();
  const signal = AbortSignal.any([request.signal, abort.signal]);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ScanEvent) => {
        if (!signal.aborted) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };
      try {
        send({ type: "step", step: "download" });
        const repo = await getOwnPublicRepo(body.data.repo, session.token);
        const files = await downloadRepo(repo, signal);
        if (!files.size) throw new UserError("This repo has no code files that we can read.");
        send({ type: "step", step: "check" });
        const checked = scan(files);
        send({ type: "step", step: "explain" });
        const { report, tailored } = await explainForApp(checked, files, signal);
        send({ type: "done", report, repo: repo.full_name, branch: repo.default_branch, tailored });
      } catch (error) {
        if (!(error instanceof UserError)) console.error("Scan failed:", error instanceof Error ? error.name : "unknown");
        send(error instanceof UserError ? { type: "error", message: error.message, signIn: error.status === 401 } : { type: "error", message: "Something went wrong on our side. Try again in a minute." });
      }
      if (!signal.aborted) controller.close();
    },
    cancel: () => abort.abort(),
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
