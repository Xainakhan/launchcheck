import type { RuleId } from "@/scanner/types";

export interface Sample {
  name: string;
  files: Record<string, string>;
  /** Every problem put there on purpose: rule, then file. One entry per place. */
  planted: [RuleId, string][];
}
