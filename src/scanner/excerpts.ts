import { hideSecrets } from "./secrets";
import type { Excerpt, Files, Finding, Place } from "./types";

/** Lines shown around the one with the problem. */
const AROUND = { before: 3, after: 4 };
const MAX_LINE_LENGTH = 160;
/** Places of one finding that come with code. The others only name their file and line. */
const MAX_WITH_CODE = 20;

const shorten = (line: string) => (line.length > MAX_LINE_LENGTH ? `${line.slice(0, MAX_LINE_LENGTH)}…` : line);

/** Adds the code around each place, so people see the problem where it is. */
export function withExcerpts(findings: Finding[], files: Files): Finding[] {
  const safeLines = new Map<string, string[]>();
  const linesOf = (file: string) => {
    // Secrets are hidden before cutting, because half a key no longer looks like one.
    const lines = safeLines.get(file) ?? hideSecrets(files.get(file) ?? "", file).split(/\r?\n/);
    safeLines.set(file, lines);
    return lines;
  };
  const excerptOf = ({ file, line }: Place): Excerpt => {
    const start = Math.max(0, line - 1 - AROUND.before);
    return { from: start + 1, lines: linesOf(file).slice(start, line + AROUND.after).map(shorten) };
  };
  return findings.map((finding) => ({
    ...finding,
    places: finding.places.map((place, i) => (i < MAX_WITH_CODE ? { ...place, excerpt: excerptOf(place) } : place)),
  }));
}
