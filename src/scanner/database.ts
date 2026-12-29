import { lineAt } from "./paths";
import { RuleId, type Files, type Hit } from "./types";

interface Found {
  hits: Hit[];
  /** How many tables or rule files were read. */
  tables: number;
}

const blank = (s: string) => s.replace(/[^\n]/g, " ");

/* ---------- Supabase ---------- */

const SUPABASE_FOLDER = /(^|\/)supabase\//;
const PUBLIC_SCHEMA = "public";
const TABLE = String.raw`(?:only\s+)?(?:"?(\w+)"?\s*\.\s*)?"?(\w+)"?`;
const NAME = String.raw`("[^"]+"|\w+)`;
const STATEMENTS = new RegExp(
  [
    String.raw`\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?${TABLE}\s*\(`,
    String.raw`\balter\s+table\s+(?:if\s+exists\s+)?${TABLE}\s+(enable|disable)\s+row\s+level\s+security`,
    String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?${TABLE}`,
    String.raw`\bcreate\s+policy\s+${NAME}\s+on\s+${TABLE}([^;]*)`,
    String.raw`\bdrop\s+policy\s+(?:if\s+exists\s+)?${NAME}\s+on\s+${TABLE}`,
  ].join("|"),
  "gi",
);

enum PolicyAction {
  Select = "select",
  Insert = "insert",
  Update = "update",
  Delete = "delete",
  All = "all",
}
/** Reading can be public on purpose. Open inserts are common for contact forms. */
const RISKY_ACTIONS = new Set<string>([PolicyAction.All, PolicyAction.Update, PolicyAction.Delete]);

/** Only the public schema can be reached from a browser. */
const publicTable = (schema: string | undefined, name: string) => ((schema ?? PUBLIC_SCHEMA).toLowerCase() === PUBLIC_SCHEMA ? name.toLowerCase() : null);
const policyKey = (table: string, policy: string) => `${table}/${policy.toLowerCase()}`;

/** Says who an always-true policy lets in, or null when the policy is fine. */
function openPolicyLabel(table: string, body: string): string | null {
  const action = /\bfor\s+(select|insert|update|delete|all)\b/i.exec(body)?.[1]?.toLowerCase() ?? PolicyAction.All;
  const always = /\b(?:using|with\s+check)\s*\(\s*\(?\s*true\s*\)?\s*\)/i.test(body);
  const serviceOnly = /\bto\s+"?service_role/i.test(body);
  if (!always || serviceOnly || !RISKY_ACTIONS.has(action)) return null;
  const allowed = action === PolicyAction.All ? "read, change and delete" : action;
  const who = /\bto\s+"?authenticated/i.test(body) ? "every logged-in user" : "everyone";
  return `Table "${table}": ${allowed} allowed for ${who}`;
}

/** Follows the migrations in order, and remembers what each table and policy ends up as. */
class SupabaseSchema {
  /** Null once row level security is switched on. */
  private readonly tables = new Map<string, Hit | null>();
  private readonly policies = new Map<string, Hit>();

  run(file: string, sql: string): void {
    for (const m of sql.matchAll(STATEMENTS)) {
      const [, createSchema, created, alterSchema, altered, rowSecurity, dropSchema, dropped, policy, policySchema, policyTable, policyBody, droppedPolicy, oldSchema, oldTable] = m;
      const at = { file, line: lineAt(sql, m.index) };
      if (created) this.createTable(publicTable(createSchema, created), at);
      else if (altered) this.setRowSecurity(publicTable(alterSchema, altered), rowSecurity!.toLowerCase() === "enable", at);
      else if (dropped) this.dropTable(publicTable(dropSchema, dropped));
      else if (policy) this.createPolicy(publicTable(policySchema, policyTable!), policy, policyBody!, at);
      else if (droppedPolicy) this.dropPolicy(publicTable(oldSchema, oldTable!), droppedPolicy);
    }
  }

  result(): Found {
    const openTables = [...this.tables.values()].filter((hit) => hit !== null);
    return { hits: [...openTables, ...this.policies.values()], tables: this.tables.size };
  }

  private createTable(table: string | null, at: Pick<Hit, "file" | "line">) {
    if (table && !this.tables.has(table)) this.setRowSecurity(table, false, at);
  }

  private setRowSecurity(table: string | null, on: boolean, at: Pick<Hit, "file" | "line">) {
    if (table) this.tables.set(table, on ? null : { rule: RuleId.RlsOff, ...at, label: `Table "${table}"` });
  }

  private dropTable(table: string | null) {
    if (!table) return;
    this.tables.delete(table);
    for (const key of this.policies.keys()) if (key.startsWith(policyKey(table, ""))) this.policies.delete(key);
  }

  private createPolicy(table: string | null, policy: string, body: string, at: Pick<Hit, "file" | "line">) {
    const label = table && openPolicyLabel(table, body);
    if (label) this.policies.set(policyKey(table, policy), { rule: RuleId.PolicyOpen, ...at, label });
  }

  private dropPolicy(table: string | null, policy: string) {
    if (table) this.policies.delete(policyKey(table, policy));
  }
}

/** Supabase tables are reachable from any browser, so each one needs row level security. */
function readSupabase(files: Files): Found {
  const schema = new SupabaseSchema();
  if ([...files.keys()].some((f) => SUPABASE_FOLDER.test(f))) {
    const migrations = [...files].filter(([f]) => /\.sql$/i.test(f) && !/seed|(^|\/)tests?\//i.test(f)).sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [file, raw] of migrations) schema.run(file, raw.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, blank));
  }
  return schema.result();
}

/* ---------- Firebase ---------- */

const OPEN_RULE = /allow\s+([a-z,\s]+?)(?::\s*if\s+(true|request\.time\s*<[^;]+))?\s*;/g;
const WRITES = /write|create|update|delete/;

function readFirebase(files: Files): Found {
  const rules = [...files].filter(([file]) => /\.rules$/.test(file));
  const hits = rules.flatMap(([file, raw]) => {
    const text = raw.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, blank);
    return [...text.matchAll(OPEN_RULE)]
      .filter((m) => WRITES.test(m[1]!))
      .map((m): Hit => ({ rule: RuleId.FirebaseOpen, file, line: lineAt(text, m.index), label: `Anyone may ${m[1]!.trim().replace(/\s+/g, " ")}` }));
  });
  return { hits, tables: rules.length };
}

export function findOpenTables(files: Files): Found {
  const supabase = readSupabase(files);
  const firebase = readFirebase(files);
  return { hits: [...supabase.hits, ...firebase.hits], tables: supabase.tables + firebase.tables };
}
