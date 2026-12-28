"use client";
import { useEffect, useRef, useState } from "react";
import type { RepoSummary } from "@/lib/github";
import type { ScanEvent, ScanStep } from "@/lib/scan-events";
import { ReportView } from "./ReportView";

type Done = Extract<ScanEvent, { type: "done" }>;
type State = { at: "choose" } | { at: "running"; repo: string; step: ScanStep } | { at: "done"; result: Done } | { at: "failed"; repo: string; message: string; signIn: boolean };

const STEPS: [ScanStep, string][] = [
  ["download", "Getting your code from GitHub"],
  ["check", "Looking for keys, open doors and unchecked input"],
  ["explain", "Writing the explanations and fix prompts"],
];

const LOST = "The connection was lost before the check finished. Please try again.";

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<ScanEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let rest = "";
  for (;;) {
    const { value, done } = await reader.read();
    const lines = (rest + (value ?? "")).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as ScanEvent;
    if (done) {
      if (rest) yield JSON.parse(rest) as ScanEvent;
      return;
    }
  }
}

function ago(iso: string | null): string {
  if (!iso) return "";
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days < 1) return "changed today";
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  return "changed " + (days < 31 ? format.format(-days, "day") : days < 365 ? format.format(-Math.floor(days / 30), "month") : format.format(-Math.floor(days / 365), "year"));
}

export function Checker({ repos, usesAi }: { repos: RepoSummary[]; usesAi: boolean }) {
  const [state, setState] = useState<State>({ at: "choose" });
  const [filter, setFilter] = useState("");
  const running = useRef<AbortController | null>(null);
  const top = useRef<HTMLDivElement>(null);

  useEffect(() => () => running.current?.abort(), []);
  useEffect(() => {
    if (state.at !== "choose") top.current?.focus();
    window.scrollTo(0, 0);
  }, [state.at]);

  async function check(repo: string) {
    running.current?.abort();
    const abort = new AbortController();
    running.current = abort;
    setState({ at: "running", repo, step: "download" });
    const fail = (message: string, signIn = false) => setState({ at: "failed", repo, message, signIn });
    try {
      const response = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repo }), signal: abort.signal });
      if (!response.body) return fail(LOST);
      for await (const event of readEvents(response.body)) {
        if (event.type === "step") setState({ at: "running", repo, step: event.step });
        else if (event.type === "done") return setState({ at: "done", result: event });
        else return fail(event.message, event.signIn);
      }
      fail(LOST);
    } catch {
      if (!abort.signal.aborted) fail(LOST);
    }
  }

  const back = () => {
    running.current?.abort();
    setState({ at: "choose" });
  };

  if (state.at === "done") {
    const { report, repo, branch } = state.result;
    return (
      <div ref={top} tabIndex={-1} className="stage">
        <div className="toolbar">
          <button type="button" className="quiet" onClick={back}>
            Choose another repo
          </button>
          <button type="button" className="quiet" onClick={() => check(repo)}>
            Check again
          </button>
        </div>
        <ReportView report={report} name={repo} source={{ repo, branch }} />
      </div>
    );
  }

  if (state.at === "running") {
    const current = STEPS.findIndex(([id]) => id === state.step);
    return (
      <div ref={top} tabIndex={-1} className="stage">
        <p className="subject">{state.repo}</p>
        <h1>Checking your app</h1>
        <ol className="steps" aria-live="polite">
          {STEPS.map(([id, label], i) => (
            <li key={id} className={i < current ? "past" : i === current ? "now" : ""} aria-current={i === current ? "step" : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <button type="button" className="quiet" onClick={back}>
          Cancel
        </button>
      </div>
    );
  }

  if (state.at === "failed") {
    return (
      <div ref={top} tabIndex={-1} className="stage">
        <p className="subject">{state.repo}</p>
        <h1>We could not finish the check</h1>
        <p className="lead" role="alert">
          {state.message}
        </p>
        <div className="actions">
          {state.signIn ? (
            <a className="button" href="/api/auth/login">
              Sign in with GitHub
            </a>
          ) : (
            <button type="button" className="button" onClick={() => check(state.repo)}>
              Try again
            </button>
          )}
          <button type="button" className="quiet" onClick={back}>
            Choose another repo
          </button>
        </div>
      </div>
    );
  }

  const query = filter.trim().toLowerCase();
  const shown = repos.filter((r) => r.fullName.toLowerCase().includes(query));
  return (
    <div ref={top} tabIndex={-1} className="stage">
      <h1>Which app should we check?</h1>
      <p className="lead">These are your public repos, with the newest changes first.</p>
      {repos.length === 0 ? (
        <p className="empty">You have no public repos yet. This version can&rsquo;t check private ones.</p>
      ) : (
        <>
          {repos.length > 6 && (
            <label className="search">
              Find a repo
              <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} autoComplete="off" spellCheck={false} />
            </label>
          )}
          <ul className="repos">
            {shown.map((r) => (
              <li key={r.fullName}>
                <button type="button" onClick={() => check(r.fullName)}>
                  <span className="repo-name">{r.fullName}</span>
                  <span className="repo-about">{[r.language, ago(r.pushedAt)].filter(Boolean).join(", ")}</span>
                  <span className="go">Check</span>
                </button>
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="empty">No repo matches &ldquo;{filter}&rdquo;.</p>}
        </>
      )}
      <p className="fine">
        We read the code once and don&rsquo;t keep it.{usesAi && " Short pieces of code around each problem go to Claude, an AI model by Anthropic, to write the explanations. Keys are taken out first."}
      </p>
    </div>
  );
}
