import { expect, test } from "vitest";
import { hideSecrets } from "@/scanner/secrets";
import { scan, type Files } from "@/scanner";
import { samples } from "./samples";
import { fake } from "./samples/keys";

// Put together here, so no scanner takes them for real passwords.
const PASSWORD = ["Zq7", "mB4", "xW9", "rT2"].join("");

const placesIn = (files: Files) => scan(files).findings.flatMap((f) => f.places);

test("every place comes with the line it points to", () => {
  for (const sample of samples) {
    const files = new Map(Object.entries(sample.files));
    for (const { file, line, excerpt } of placesIn(files)) {
      const real = files.get(file)!.split("\n");
      expect(excerpt!.lines.length).toBeGreaterThan(0);
      expect(line).toBeGreaterThanOrEqual(excerpt!.from);
      expect(line).toBeLessThan(excerpt!.from + excerpt!.lines.length);
      // The start of a line holds a name, not a value, so it is never hidden.
      expect(excerpt!.lines[line - excerpt!.from]!.slice(0, 4)).toBe(real[line - 1]!.slice(0, 4));
    }
  }
});

test("no key reaches the report", () => {
  for (const key of Object.values(fake)) {
    const files = new Map([
      ["lib/a.ts", `const k = "${key}";\nconst b = 1;`],
      [".env", `THING=${key}`],
      ["config.yml", `thing: ${key}`],
    ]);
    expect(JSON.stringify(scan(files))).not.toContain(key.trim().split("\n").at(-1));
  }
});

test.each([
  ["a.ts", `const password = "${PASSWORD}";`],
  ["a.ts", `put({ ".env": "SESSION_PASSWORD=${PASSWORD}\\n" })`],
  ["a.ts", `fetch(url, { headers: { Authorization: "Bearer ${PASSWORD}" } })`],
  ["a.json", `{ "dbPassword": "${PASSWORD}" }`],
  ["a.ts", `connect("postgres://app:${PASSWORD}@db.host.com/app")`],
  ["a.ts", `connect("amqp://app:${PASSWORD}@queue.host.com")`],
  [".env.local", `ANYTHING=${PASSWORD}`],
  ["deploy/app.yml", `password: ${PASSWORD}`],
  [".npmrc", `//registry.host.com/:_authToken=${PASSWORD}`],
  ["a.sh", `export DB_PASSWORD=${PASSWORD}`],
  ["a.ts", `const password = "it's ${PASSWORD}";`],
])("a password in %s is hidden: %s", (file, code) => {
  const shown = hideSecrets(`before\n${code}\nafter`, file);
  expect(shown).not.toContain(PASSWORD);
  expect(shown).toContain("••••");
  expect(shown.split("\n")).toHaveLength(3);
});

test("a private key is hidden on every line it spans", () => {
  const body = Array.from({ length: 4 }, (_, i) => `${PASSWORD}${i}`.repeat(4)).join("\n");
  const shown = hideSecrets(`-----BEGIN PRIVATE KEY-----\n${body}\n-----END PRIVATE KEY-----\nrest`, "key.pem");
  expect(shown).not.toContain(PASSWORD);
  expect(shown.split("\n")).toHaveLength(7);
  expect(shown).toMatch(/rest$/);
});

test("ordinary code stays readable", () => {
  const code = 'export async function POST(request: Request) {\n  const { email } = await request.json();\n  await db.insert(users).values({ email });\n}';
  expect(hideSecrets(code, "app/api/route.ts")).toBe(code);
});

test("a very long line does not take long to hide", () => {
  const started = performance.now();
  hideSecrets(`${"a_secret".repeat(20_000)}\n${"x".repeat(200_000)}`, "a.yml");
  expect(performance.now() - started).toBeLessThan(1_000);
});
