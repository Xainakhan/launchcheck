export type Severity = "critical" | "high" | "medium";
export type CheckId = "keys" | "login" | "input";

export interface Place {
  file: string;
  line: number;
  /** What is at this spot, e.g. "POST /api/orders" or "OpenAI key sk-pro••••". Never a full secret. */
  label: string;
}

/** What a rule reports. Wording lives in advice.ts. */
export interface Hit extends Place {
  rule: RuleId;
}

export type RuleId =
  | "live-key"
  | "env-file"
  | "browser-secret"
  | "google-key"
  | "possible-secret"
  | "admin-open"
  | "write-open"
  | "read-open"
  | "webhook-open"
  | "page-open"
  | "rls-off"
  | "policy-open"
  | "firebase-open"
  | "sql-injection"
  | "body-passthrough"
  | "input-unchecked"
  | "limit-login"
  | "limit-cost"
  | "limit-public";

export interface Finding {
  id: RuleId;
  check: CheckId;
  severity: Severity;
  title: string;
  what: string;
  steps: string[];
  prompt: string;
  places: Place[];
}

export interface CheckResult {
  id: CheckId;
  /** "unknown" means there was nothing we know how to read, which is not a pass. */
  status: "problems" | "clear" | "unknown";
  note: string;
}

export interface Report {
  verdict: "stop" | "fix-soon" | "nothing-found" | "partial";
  findings: Finding[];
  checks: CheckResult[];
  filesRead: number;
  routesRead: number;
}

/** Repo-relative path (forward slashes) to file text. */
export type Files = Map<string, string>;
