import type { ScanStep } from "@/lib/scan-events";
import type { Report } from "@/scanner/types";

/** Names of the messages between the window and the main process. */
export enum Channel {
  Choose = "folder:choose",
  Scan = "scan:start",
  Cancel = "scan:cancel",
  Step = "scan:step",
}

/** Files that were seen but not checked. */
export interface LeftOut {
  /** Files that git ignores, so they are not uploaded with the code. */
  ignored: number;
  /** A few of those that hold settings, such as ".env.local". */
  ignoredSettings: string[];
  unreadable: number;
}

export type ScanOutcome = { report: Report; leftOut: LeftOut } | { problem: string } | { cancelled: true };

/** Everything the window can ask for. It never sees or sends a full folder path. */
export interface DesktopApi {
  /** Opens the folder picker and answers with the name of the folder, or null when nothing was picked. */
  chooseFolder(): Promise<string | null>;
  /** Checks the folder that was picked last. */
  scan(): Promise<ScanOutcome>;
  cancel(): Promise<void>;
  /** Calls back at every step, until the returned function is called. */
  onStep(listener: (step: ScanStep) => void): () => void;
}
