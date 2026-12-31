import { PLACES_HEADING } from "@/scanner/findings";
import { RuleId, type Finding, type Report } from "@/scanner/types";

const SAVED_IN_REPO = "is saved in the repo";
const NOT_KEPT_OUT = "is not kept out of git";

type Wording = Partial<Pick<Finding, "title" | "what">> & { ask?: string };

/** The ready-written text is about a repo on GitHub. A folder may not be online yet, so these say what is true here. */
const LOCAL: Partial<Record<RuleId, Wording>> = {
  [RuleId.LiveKey]: {
    what: "Anyone who gets a copy of this code can use the key as if they were you. If you put the code on GitHub or share the folder, bots can find it within minutes. They could run up your bill or read your data.",
  },
  [RuleId.EnvFile]: {
    title: "Your private settings file is not kept out of git",
    what: "A .env file is where apps keep passwords and keys. Yours goes along with the code when you upload it, so anyone who can see the code can open it.",
    ask: "A .env file with real values is not kept out of git in this project. If it is committed, stop tracking it. If it is not, make sure it never gets committed.",
  },
};

function reword(finding: Finding): Finding {
  const wording = LOCAL[finding.id];
  if (!wording) return finding;
  const { ask, ...text } = wording;
  const local = (label: string) => label.replace(SAVED_IN_REPO, NOT_KEPT_OUT);
  const prompt = ask ? ask + finding.prompt.slice(finding.prompt.indexOf(PLACES_HEADING)) : finding.prompt;
  return { ...finding, ...text, prompt: prompt.replaceAll(SAVED_IN_REPO, NOT_KEPT_OUT), places: finding.places.map((p) => ({ ...p, label: local(p.label) })) };
}

export const withLocalWording = (report: Report): Report => ({ ...report, findings: report.findings.map(reword) });
