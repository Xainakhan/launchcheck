import type { Report } from "@/scanner";

export type ScanStep = "download" | "check" | "explain";

/** One line of JSON each, sent while the scan runs. */
export type ScanEvent =
  | { type: "step"; step: ScanStep }
  | { type: "done"; report: Report; repo: string; branch: string; tailored: boolean }
  | { type: "error"; message: string; signIn?: boolean };
