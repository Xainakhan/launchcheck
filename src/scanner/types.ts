export enum Severity {
  Critical = "critical",
  High = "high",
  Medium = "medium",
}

export enum CheckId {
  Keys = "keys",
  Login = "login",
  Input = "input",
}

export enum CheckStatus {
  Problems = "problems",
  Clear = "clear",
  /** There was nothing we know how to read, which is not a pass. */
  Unknown = "unknown",
}

export enum Verdict {
  Stop = "stop",
  FixSoon = "fix-soon",
  NothingFound = "nothing-found",
  Partial = "partial",
}

export enum RuleId {
  LiveKey = "live-key",
  EnvFile = "env-file",
  BrowserSecret = "browser-secret",
  GoogleKey = "google-key",
  PossibleSecret = "possible-secret",
  AdminOpen = "admin-open",
  WriteOpen = "write-open",
  ReadOpen = "read-open",
  WebhookOpen = "webhook-open",
  PageOpen = "page-open",
  RlsOff = "rls-off",
  PolicyOpen = "policy-open",
  FirebaseOpen = "firebase-open",
  SqlInjection = "sql-injection",
  BodyPassthrough = "body-passthrough",
  InputUnchecked = "input-unchecked",
  LimitLogin = "limit-login",
  LimitCost = "limit-cost",
  LimitPublic = "limit-public",
}

/** A few lines of a file, with every secret hidden. */
export interface Excerpt {
  /** Line number of the first line. */
  from: number;
  lines: string[];
}

export interface Place {
  file: string;
  line: number;
  /** What is at this spot, e.g. "POST /api/orders" or "OpenAI key sk-pro••••". Never a full secret. */
  label: string;
  /** The code around this spot. Left out when a problem is in very many places. */
  excerpt?: Excerpt;
}

/** What a rule reports. Wording lives in advice.ts. */
export interface Hit extends Place {
  rule: RuleId;
}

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
  status: CheckStatus;
  note: string;
}

export interface Report {
  verdict: Verdict;
  findings: Finding[];
  checks: CheckResult[];
  filesRead: number;
  routesRead: number;
}

/** Repo-relative path (forward slashes) to file text. */
export type Files = Map<string, string>;
