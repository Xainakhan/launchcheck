import type { Node } from "@babel/types";
import { chain, lineOf, walk, type Module, type Project } from "./code";
import { isScript, isTestPath } from "./paths";
import { RuleId, type Hit } from "./types";

const SQL = /^\s*(select\b[\s\S]*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b)/i;

/** Lines where text is glued into a SQL statement. Tagged templates (sql`...`) are safe and skipped. */
function gluedSql(m: Module): number[] {
  const lines: number[] = [];
  const harmless = (e: Node, before: string) => {
    const name = chain(e);
    const def = e.type === "Identifier" ? m.defs.get(e.name) : undefined;
    // Fixed values, and helpers that take nothing in, cannot carry what a visitor typed.
    if (def && (/Literal$/.test(def.type) ? def.type !== "TemplateLiteral" || def.expressions.length === 0 : def.type === "CallExpression" && def.arguments.length === 0 && !/req|param|input|body/i.test(chain(def)))) return true;
    return /\$$/.test(before) || /^[A-Z][A-Z0-9_]*$/.test(name) || /(placeholders?|columns?|fields|table\w*|schema|where\w*|clauses?|orderBy|conditions?)$|\.join$|escape/i.test(name) || e.type === "NumericLiteral";
  };
  walk(m.ast, (n, parents) => {
    const parent = parents[parents.length - 1];
    if (n.type === "TemplateLiteral" && n.expressions.length && parent?.type !== "TaggedTemplateExpression") {
      const full = n.quasis.map((q) => q.value.raw).join("x");
      if (SQL.test(full) && n.expressions.some((e, i) => !harmless(e as Node, n.quasis[i]!.value.raw))) lines.push(lineOf(n));
    } else if (n.type === "BinaryExpression" && n.operator === "+" && parent?.type !== "BinaryExpression") {
      let left: Node = n;
      const parts: Node[] = [];
      while (left.type === "BinaryExpression") {
        parts.unshift(left.right);
        left = left.left as Node;
      }
      const literals = [left, ...parts].map((p) => (p.type === "StringLiteral" ? p.value : "x")).join("");
      if (left.type === "StringLiteral" && SQL.test(literals) && parts.some((p) => p.type !== "StringLiteral" && !harmless(p, ""))) lines.push(lineOf(n));
    }
  });
  return lines;
}

const SKIPPED_FOLDER = /(^|\/)(scripts?|migrations?|seeds?)\//;
const CONFIG_FILE = /\.config\.[a-z]+$/;
const MENTIONS_SQL = /select|insert|update|delete/i;
const BUNDLE_MIN_LENGTH = 5_000;
const BUNDLE_LINE_LENGTH = 400;

/** Built bundles are not the person's own code. */
const isBundle = (text: string) => text.length > BUNDLE_MIN_LENGTH && text.length / text.split("\n").length > BUNDLE_LINE_LENGTH;

export function findGluedSql(project: Project): Hit[] {
  const hits: Hit[] = [];
  for (const [file, text] of project.files) {
    if (!isScript(file) || isTestPath(file) || SKIPPED_FOLDER.test(file) || CONFIG_FILE.test(file)) continue;
    const m = !isBundle(text) && MENTIONS_SQL.test(text) ? project.module(file) : null;
    if (!m) continue;
    for (const line of gluedSql(m)) hits.push({ rule: RuleId.SqlInjection, file, line, label: "A value is joined into the text of a database command" });
  }
  return hits;
}
