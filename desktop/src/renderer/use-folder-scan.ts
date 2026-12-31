import { useEffect, useState } from "react";
import { ScanStep } from "@/lib/scan-events";
import type { ScanOutcome } from "../shared/desktop-api";

export enum Stage {
  Choose = "choose",
  Running = "running",
  Done = "done",
  Failed = "failed",
}

type Checked = Extract<ScanOutcome, { report: unknown }>;

export type State =
  | { stage: Stage.Choose }
  | { stage: Stage.Running; name: string; step: ScanStep }
  | ({ stage: Stage.Done; name: string } & Checked)
  | { stage: Stage.Failed; name: string; message: string };

export function useFolderScan() {
  const [state, setState] = useState<State>({ stage: Stage.Choose });
  useEffect(() => window.launchcheck.onStep((step) => setState((now) => (now.stage === Stage.Running ? { ...now, step } : now))), []);

  async function check(name: string) {
    setState({ stage: Stage.Running, name, step: ScanStep.Download });
    const outcome = await window.launchcheck.scan();
    if ("cancelled" in outcome) return setState({ stage: Stage.Choose });
    setState("report" in outcome ? { stage: Stage.Done, name, ...outcome } : { stage: Stage.Failed, name, message: outcome.problem });
  }

  /** Closing the picker without a choice leaves everything as it was. */
  async function choose() {
    const name = await window.launchcheck.chooseFolder();
    if (name) await check(name);
  }

  return { state, choose, check, cancel: () => window.launchcheck.cancel() };
}
