import { ADVICE } from "./advice";
import { Severity, type Finding, type Hit, type Place, type RuleId } from "./types";

/** Starts the list of places in every prompt. Everything after it is ours and never rewritten. */
export const PLACES_HEADING = "\n\nWhere:\n";
const RULES_HEADING = "\n\nRules:\n";
const CLOSING_RULE = "Change only what this needs. When you finish, list the files you changed and tell me how to test it.";
const MAX_PROMPT_PLACES = 25;
const MAX_NAME_LENGTH = 200;

const RANK: Record<Severity, number> = { [Severity.Critical]: 0, [Severity.High]: 1, [Severity.Medium]: 2 };

/** File names come from the scanned repo, so keep them to one plain line before they go into a prompt. */
const plain = (text: string) => text.replace(/[^\x20-\x7E\u00A0-\uFFFF]|[`\u2028\u2029]/g, "").slice(0, MAX_NAME_LENGTH);
const bullets = (lines: string[]) => lines.map((line) => `- ${line}`).join("\n");

function buildPrompt(id: RuleId, places: Place[]): string {
  const { ask, rules } = ADVICE[id];
  const shown = places.slice(0, MAX_PROMPT_PLACES).map((p) => `${plain(p.file)}:${p.line} (${plain(p.label)})`);
  const hidden = places.length - shown.length;
  if (hidden > 0) shown.push(`and ${hidden} more places like these. Search the project for them.`);
  return ask + PLACES_HEADING + bullets(shown) + RULES_HEADING + bullets([...rules, CLOSING_RULE]);
}

function byPlace(a: Place, b: Place): number {
  if (a.file === b.file) return a.line - b.line;
  return a.file < b.file ? -1 : 1;
}

/** Groups what the rules reported into findings, the most urgent first. */
export function toFindings(hits: Hit[]): Finding[] {
  const groups = new Map<RuleId, Place[]>();
  for (const { rule, ...place } of hits) groups.set(rule, [...(groups.get(rule) ?? []), place]);
  return [...groups]
    .map(([id, found]): Finding => {
      const { check, severity, title, what, steps } = ADVICE[id];
      const places = found.sort(byPlace);
      return { id, check, severity, title: title(places.length), what, steps, prompt: buildPrompt(id, places), places };
    })
    .sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.places.length - a.places.length);
}
