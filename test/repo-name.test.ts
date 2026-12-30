import { expect, test } from "vitest";
import { parseRepoName } from "@/lib/repo-name";

test.each([
  "https://github.com/ann/my-app",
  "  https://github.com/ann/my-app/  ",
  "http://www.github.com/ann/my-app",
  "github.com/ann/my-app.git",
  "https://github.com/ann/my-app/tree/main/src?tab=readme#top",
  "git@github.com:ann/my-app.git",
  "ann/my-app",
])("finds the repo in %s", (pasted) => expect(parseRepoName(pasted)).toBe("ann/my-app"));

test.each(["", "   ", "my-app", "https://github.com", "https://github.com/ann", "https://my-app.vercel.app", "https://my-app.lovable.app/home", "gitlab.com/ann/my-app", "https://evil.test/github.com/ann/my-app", "ann/..", "ann/my app", "//evil.test", `ann/${"a".repeat(200)}`])(
  "refuses %j",
  (pasted) => expect(parseRepoName(pasted)).toBeNull(),
);

test("refuses a missing value", () => expect(parseRepoName(null)).toBeNull());
