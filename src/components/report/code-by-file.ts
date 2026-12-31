import type { Place } from "@/scanner/types";

export interface CodeLine {
  number: number;
  text: string;
  /** What is wrong on this line. Empty for the lines around it. */
  problems: string[];
  /** Some lines were left out just above this one. */
  afterGap: boolean;
}

export interface FileCode {
  file: string;
  places: Place[];
  lines: CodeLine[];
}

function toLines(places: Place[]): CodeLine[] {
  const texts = new Map(places.flatMap(({ excerpt }) => excerpt?.lines.map((text, i): [number, string] => [excerpt.from + i, text]) ?? []));
  const numbers = [...texts.keys()].sort((a, b) => a - b);
  return numbers.map((number, i) => ({
    number,
    text: texts.get(number)!,
    problems: places.filter((p) => p.line === number).map((p) => p.label),
    afterGap: i > 0 && numbers[i - 1] !== number - 1,
  }));
}

/** Puts the places of one file together, so lines that two problems share are shown once. */
export function codeByFile(places: Place[]): FileCode[] {
  const files = new Map<string, Place[]>();
  for (const place of places) files.set(place.file, [...(files.get(place.file) ?? []), place]);
  return [...files].map(([file, inFile]) => ({ file, places: inFile, lines: toLines(inFile.filter((p) => p.excerpt)) }));
}
