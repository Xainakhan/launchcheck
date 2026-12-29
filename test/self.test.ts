import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { scan } from "@/scanner";
import { shouldRead } from "@/scanner/paths";

test("Launchcheck passes its own check", () => {
  const paths = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter((p) => p && shouldRead(p) && existsSync(p));
  const files = new Map(paths.filter((p) => !p.startsWith("test/") && !p.startsWith("src/samples/")).map((p) => [p, readFileSync(p, "utf8")]));
  expect(scan(files).findings.flatMap((f) => f.places.map((p) => `${f.id} ${p.file}:${p.line}`))).toEqual([]);
});
