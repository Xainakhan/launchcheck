import { scan } from "@/scanner";
import type { Sample } from "@/samples";

export interface Score {
  name: string;
  planted: number;
  found: number;
  missed: string[];
  wrong: string[];
}

/** Compares what the scanner reports with what was planted, place by place. */
export function score(sample: Sample): Score {
  const report = scan(new Map(Object.entries(sample.files)));
  const reported = report.findings.flatMap((f) => f.places.map((p) => `${f.id} in ${p.file}`));
  const missed: string[] = [];
  for (const [rule, file] of sample.planted) {
    const i = reported.indexOf(`${rule} in ${file}`);
    if (i === -1) missed.push(`${rule} in ${file}`);
    else reported.splice(i, 1);
  }
  return { name: sample.name, planted: sample.planted.length, found: sample.planted.length - missed.length, missed, wrong: reported };
}
