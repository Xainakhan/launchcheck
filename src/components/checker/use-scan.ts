import { useEffect, useRef, useState } from "react";
import { AppPath } from "@/lib/paths";
import { ScanEventType, ScanStep, type ScanEvent } from "@/lib/scan-events";
import { readEvents } from "./read-events";

export enum Stage {
  Choose = "choose",
  Running = "running",
  Done = "done",
  Failed = "failed",
}

export type ScanState =
  | { stage: Stage.Choose }
  | { stage: Stage.Running; repo: string; step: ScanStep }
  | { stage: Stage.Done; result: Extract<ScanEvent, { type: ScanEventType.Done }> }
  | { stage: Stage.Failed; repo: string; message: string; signIn: boolean };

const CONNECTION_LOST = "The connection was lost before the check finished. Please try again.";

function toState(event: ScanEvent, repo: string): ScanState {
  switch (event.type) {
    case ScanEventType.Step:
      return { stage: Stage.Running, repo, step: event.step };
    case ScanEventType.Done:
      return { stage: Stage.Done, result: event };
    case ScanEventType.Error:
      return { stage: Stage.Failed, repo, message: event.message, signIn: event.signIn ?? false };
  }
}

/** Runs one check at a time and keeps track of how far it is. */
export function useScan() {
  const [state, setState] = useState<ScanState>({ stage: Stage.Choose });
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  async function start(repo: string, sharePrivateCode: boolean) {
    running.current?.abort();
    const abort = new AbortController();
    running.current = abort;
    setState({ stage: Stage.Running, repo, step: ScanStep.Download });
    const lost = () => setState({ stage: Stage.Failed, repo, message: CONNECTION_LOST, signIn: false });
    try {
      const response = await fetch(AppPath.Scan, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ repo, sharePrivateCode }), signal: abort.signal });
      if (!response.body) return lost();
      for await (const event of readEvents(response.body)) {
        setState(toState(event, repo));
        if (event.type !== ScanEventType.Step) return;
      }
      lost();
    } catch {
      if (!abort.signal.aborted) lost();
    }
  }

  function reset() {
    running.current?.abort();
    setState({ stage: Stage.Choose });
  }

  return { state, start, reset };
}
