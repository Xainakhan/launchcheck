import type { Report } from "@/scanner/types";

export enum ScanStep {
  Download = "download",
  Check = "check",
  Explain = "explain",
}

export enum ScanEventType {
  Step = "step",
  Done = "done",
  Error = "error",
}

/** One line of JSON each, sent while the scan runs. */
export type ScanEvent =
  | { type: ScanEventType.Step; step: ScanStep }
  | { type: ScanEventType.Done; report: Report; repo: string; branch: string; tailored: boolean }
  | { type: ScanEventType.Error; message: string; signIn?: boolean };
