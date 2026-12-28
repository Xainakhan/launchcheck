import type { Files, Hit } from "./types";
import { lineAt } from "./paths";

const blank = (s: string) => s.replace(/[^\n]/g, " ");
const TABLE = String.raw`(?:only\s+)?(?:"?(\w+)"?\s*\.\s*)?"?(\w+)"?`;

/** Supabase tables are reachable from any browser, so each one needs row level security. */
export function findOpenTables(files: Files): { hits: Hit[]; tables: number } {
  const hits: Hit[] = [];
  const tables = new Map<string, Hit>();
  const policies = new Map<string, Hit>();
  const isSupabase = [...files.keys()].some((f) => /(^|\/)supabase\//.test(f));
  if (isSupabase) {
    const sqlFiles = [...files].filter(([f]) => /\.sql$/i.test(f) && !/seed|(^|\/)tests?\//i.test(f)).sort(([a], [b]) => (a < b ? -1 : 1));
    for (const [file, raw] of sqlFiles) {
      const sql = raw.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, blank);
      const statement = new RegExp(
        [
          String.raw`\bcreate\s+table\s+(?:if\s+not\s+exists\s+)?${TABLE}\s*\(`,
          String.raw`\balter\s+table\s+(?:if\s+exists\s+)?${TABLE}\s+(enable|disable)\s+row\s+level\s+security`,
          String.raw`\bdrop\s+table\s+(?:if\s+exists\s+)?${TABLE}`,
          String.raw`\bcreate\s+policy\s+("[^"]+"|\w+)\s+on\s+${TABLE}([^;]*)`,
          String.raw`\bdrop\s+policy\s+(?:if\s+exists\s+)?("[^"]+"|\w+)\s+on\s+${TABLE}`,
        ].join("|"),
        "gi",
      );
      for (const m of sql.matchAll(statement)) {
        const line = lineAt(sql, m.index);
        const at = (schema: string | undefined, name: string) => ((schema ?? "public").toLowerCase() === "public" ? name.toLowerCase() : null);
        if (m[2]) {
          const t = at(m[1], m[2]);
          if (t && !tables.has(t)) tables.set(t, { rule: "rls-off", file, line, label: `Table "${t}"` });
        } else if (m[4]) {
          const t = at(m[3], m[4]);
          const hit = t ? tables.get(t) : undefined;
          if (t && m[5]!.toLowerCase() === "enable") tables.set(t, { ...(hit ?? { file, line, label: "" }), rule: "rls-off", label: "" });
          else if (t) tables.set(t, { rule: "rls-off", file, line, label: `Table "${t}"` });
        } else if (m[7]) {
          const t = at(m[6], m[7]);
          if (t) {
            tables.delete(t);
            for (const key of policies.keys()) if (key.startsWith(`${t}/`)) policies.delete(key);
          }
        } else if (m[8]) {
          const t = at(m[9], m[10]!);
          const body = m[11]!;
          const action = /\bfor\s+(select|insert|update|delete|all)\b/i.exec(body)?.[1]?.toLowerCase() ?? "all";
          const always = /\b(?:using|with\s+check)\s*\(\s*\(?\s*true\s*\)?\s*\)/i.test(body);
          const serviceOnly = /\bto\s+"?service_role/i.test(body);
          // Reading can be public on purpose. Open inserts are common for contact forms.
          if (t && always && !serviceOnly && (action === "all" || action === "update" || action === "delete"))
            policies.set(`${t}/${m[8].toLowerCase()}`, {
              rule: "policy-open",
              file,
              line,
              label: `Table "${t}": ${action === "all" ? "read, change and delete" : action} allowed for ${/\bto\s+"?authenticated/i.test(body) ? "every logged-in user" : "everyone"}`,
            });
        } else if (m[12]) {
          const t = at(m[13], m[14]!);
          if (t) policies.delete(`${t}/${m[12].toLowerCase()}`);
        }
      }
    }
    hits.push(...[...tables.values()].filter((t) => t.label), ...policies.values());
  }

  let rules = 0;
  for (const [file, raw] of files) {
    if (!/\.rules$/.test(file)) continue;
    rules++;
    const text = raw.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, blank);
    for (const m of text.matchAll(/allow\s+([a-z,\s]+?)(?::\s*if\s+(true|request\.time\s*<[^;]+))?\s*;/g)) {
      if (/write|create|update|delete/.test(m[1]!))
        hits.push({ rule: "firebase-open", file, line: lineAt(text, m.index), label: `Anyone may ${m[1]!.trim().replace(/\s+/g, " ")}` });
    }
  }
  return { hits, tables: tables.size + rules };
}
