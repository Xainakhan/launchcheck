import { fake } from "./keys";
import type { Sample } from "./types";

/** Nothing wrong here. Everything the scanner says about it is a false alarm. */
export const safe: Sample = {
  name: "Carefully built app",
  files: {
    ".env.example": "OPENAI_API_KEY=sk-your-key-here\nAUTH_SECRET=\n",
    "auth.ts": `import NextAuth from "next-auth";
import GitHub from "next-auth/providers/github";
export const { handlers, auth, signIn, signOut } = NextAuth({ providers: [GitHub] });
`,
    "app/api/auth/[...nextauth]/route.ts": `import { handlers } from "@/auth";
export const { GET, POST } = handlers;
`,
    "app/dashboard/layout.tsx": `import { auth } from "@/auth";
import { redirect } from "next/navigation";
export default async function Layout({ children }) {
  const session = await auth();
  if (!session) redirect("/login");
  return children;
}
`,
    "app/dashboard/billing/page.tsx": `export default function Billing() { return <h1>Billing</h1>; }`,
    "lib/supabase.ts": `import { createClient } from "@supabase/supabase-js";
export const supabase = createClient("https://qzlwmdkeorit.supabase.co", "${fake.anon}");
`,
    "lib/safe-action.ts": `import { createSafeActionClient } from "next-safe-action";
import { auth } from "@/auth";
export const authedAction = createSafeActionClient().use(async ({ next }) => {
  const session = await auth();
  if (!session) throw new Error("Sign in");
  return next({ ctx: { userId: session.user.id } });
});
`,
    "app/dashboard/actions.ts": `"use server";
import { z } from "zod";
import { authedAction } from "@/lib/safe-action";
import { db } from "@/lib/db";
export const rename = authedAction.schema(z.object({ name: z.string().max(80) })).action(async ({ parsedInput, ctx }) => {
  await db.update(users).set({ name: parsedInput.name }).where(eq(users.id, ctx.userId));
});
`,
    "app/api/ask/route.ts": `import { streamText } from "ai";
import { auth } from "@/auth";
import { checkRateLimit } from "@/lib/limits";
import { z } from "zod";
const Body = z.object({ prompt: z.string().max(4000) });
export const POST = auth(async (req) => {
  if (!req.auth) return new Response(null, { status: 401 });
  if (!(await checkRateLimit(req.auth.user.id))) return new Response(null, { status: 429 });
  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return new Response(null, { status: 400 });
  return streamText({ model, prompt: parsed.data.prompt, maxOutputTokens: 500 }).toTextStreamResponse();
});
`,
    "app/api/me/route.ts": `import { getCurrentUser } from "@/lib/user";
import { sql } from "@/lib/db";
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response(null, { status: 401 });
  return Response.json(await sql\`SELECT id, name FROM users WHERE id = \${user.id}\`);
}
`,
    "lib/report.ts": `const COLUMNS = "id, name";
export const report = (pool, ids) => pool.query(\`SELECT \${COLUMNS} FROM users WHERE id IN (\${ids.map((_, i) => "$" + (i + 1)).join(",")})\`, ids);
`,
    "components/Form.tsx": `"use client";
export const Form = () => <input name="password" placeholder="At least 12 characters" type="password" />;
const labels = { password: "password-field-1", apiKey: "settings.api_key.label2" };
`,
    "tests/login.test.ts": `const password = "${fake.generic}"; test("login", () => {});`,
    "supabase/migrations/1.sql": `create table "public"."todos" ("id" int);
alter table "public"."todos" enable row level security;
create policy "own" on "public"."todos" as permissive for all to authenticated using ((auth.uid() = user_id));
create table private.jobs (id int);
`,
  },
  planted: [],
};
