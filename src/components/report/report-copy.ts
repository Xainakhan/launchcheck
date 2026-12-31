import { Tone } from "@/components/ui/tone";
import { CheckId, CheckStatus, Severity, Verdict, type Finding, type Report } from "@/scanner/types";

interface Look {
  label: string;
  tone: Tone;
}

export const CHECK_NAMES: Record<CheckId, string> = {
  [CheckId.Keys]: "Exposed keys",
  [CheckId.Login]: "Open doors",
  [CheckId.Input]: "Input and limits",
};

export const STATUS_LOOK: Record<CheckStatus, Look> = {
  [CheckStatus.Problems]: { label: "Needs work", tone: Tone.Filled },
  [CheckStatus.Clear]: { label: "Nothing found", tone: Tone.Plain },
  [CheckStatus.Unknown]: { label: "Not checked", tone: Tone.Plain },
};

export const SEVERITY_LOOK: Record<Severity, Look> = {
  [Severity.Critical]: { label: "Fix now", tone: Tone.Filled },
  [Severity.High]: { label: "Fix before launch", tone: Tone.Outlined },
  [Severity.Medium]: { label: "Worth fixing", tone: Tone.Plain },
};

const problems = (n: number) => (n === 1 ? "1 problem" : `${n} problems`);

export function headline({ verdict, findings }: Report): { title: string; text: string } {
  const total = findings.length;
  switch (verdict) {
    case Verdict.Stop: {
      const urgent = findings.filter((f) => f.severity !== Severity.Medium).length;
      const later = total > urgent ? ` ${total - urgent} more can follow after that.` : "";
      return { title: "Not ready to go online yet", text: `Fix ${problems(urgent)} first.${later} Start at the top.` };
    }
    case Verdict.FixSoon:
      return { title: "Close, with a few things to fix", text: `We found ${problems(total)}, none of them urgent.` };
    case Verdict.Partial:
      return { title: "We could only check part of this", text: "We found no problems in the parts we can read, but some checks did not apply to this code." };
    case Verdict.NothingFound:
      return { title: "We found no problems", text: "That is a good sign, not a guarantee. We check for common mistakes and can miss others." };
  }
}

/** One prompt that covers every problem, the most urgent first. */
export function promptForAll(findings: Finding[]): string {
  const tasks = findings.map((f, i) => `# ${i + 1}. ${f.title}\n\n${f.prompt}`);
  return [`This project has ${problems(findings.length)} to fix. Work through them one at a time, in this order, and tell me when each one is done.`, ...tasks].join("\n\n");
}
