import { fake } from "./keys";
import { RuleId } from "@/scanner/types";
import type { Sample } from "./types";

/** Next.js with Supabase, server actions and middleware, in a src folder. */
export const notes: Sample = {
  name: "Next.js + Supabase notes",
  files: {
    ".env": `NEXT_PUBLIC_SUPABASE_URL=https://qzlwmdkeorit.supabase.co\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${fake.anon}\nSUPABASE_SERVICE_ROLE_KEY=${fake.serviceRole}\n`,
    "src/lib/supabase/server.ts": `import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export async function createClient() {
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { cookies: { getAll: () => jar.getAll() } });
}
`,
    "src/lib/supabase/admin.ts": `import { createClient } from "@supabase/supabase-js";
export const supabaseAdmin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
`,
    "src/lib/supabase/middleware.ts": `import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
export async function updateSession(request: NextRequest) {
  const response = NextResponse.next({ request });
  const supabase = createServerClient("", "", { cookies: { getAll: () => request.cookies.getAll() } });
  const { data } = await supabase.auth.getUser();
  if (!data.user && request.nextUrl.pathname.startsWith("/dashboard")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return response;
}
`,
    "src/middleware.ts": `import { updateSession } from "@/lib/supabase/middleware";
export async function middleware(request) { return updateSession(request); }
export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
`,
    "src/app/dashboard/page.tsx": `export default function Dashboard() { return <h1>Notes</h1>; }`,
    "src/app/settings/page.tsx": `export default function Settings() { return <h1>Settings</h1>; }`,
    "src/app/actions.ts": `"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { z } from "zod";

const Note = z.object({ title: z.string().max(200), body: z.string().max(10000) });

export async function addNote(form: FormData) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error("Sign in first");
  const note = Note.parse(Object.fromEntries(form));
  await supabase.from("notes").insert({ ...note, user_id: data.user.id });
  revalidatePath("/dashboard");
}

export async function deleteUserAccount(userId: string) {
  await supabaseAdmin.from("profiles").delete().eq("id", userId);
}
`,
    "src/app/api/summarize/route.ts": `import Anthropic from "@anthropic-ai/sdk";
const anthropic = new Anthropic();
export async function POST(request: Request) {
  const { text } = await request.json();
  const message = await anthropic.messages.create({ model: "claude-opus-5-6", max_tokens: 1000, messages: [{ role: "user", content: text }] });
  return Response.json(message);
}
`,
    "src/app/api/cron/route.ts": `import { supabaseAdmin } from "@/lib/supabase/admin";
export async function GET(request: Request) {
  if (request.headers.get("authorization") !== \`Bearer \${process.env.CRON_SECRET}\`) return new Response(null, { status: 401 });
  await supabaseAdmin.from("notes").delete().lt("expires_at", new Date().toISOString());
  return Response.json({ ok: true });
}
`,
    "supabase/migrations/0001_init.sql": `create table public.notes (id uuid primary key, user_id uuid references auth.users, title text);
alter table public.notes enable row level security;
create policy "own notes" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists profiles (id uuid primary key, email text);

create table public.posts (id uuid primary key, body text);
alter table public.posts enable row level security;
create policy "read posts" on public.posts for select using (true);
create policy "change posts" on public.posts for update using (true);
`,
    "supabase/migrations/0002_tags.sql": `create table tags (id int); -- alter table tags enable row level security;
`,
    "supabase/config.toml": `[functions.send-invite]\nverify_jwt = false\n\n[functions.export]\nverify_jwt = true\n`,
    "supabase/functions/send-invite/index.ts": `import { createClient } from "jsr:@supabase/supabase-js@2";
Deno.serve(async (req) => {
  const { email } = await req.json();
  const supabaseAdmin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  await supabaseAdmin.from("invites").insert({ email });
  return new Response("ok");
});
`,
  },
  planted: [
    [RuleId.LiveKey, ".env"],
    [RuleId.PageOpen, "src/app/settings/page.tsx"],
    [RuleId.WriteOpen, "src/app/actions.ts"],
    [RuleId.InputUnchecked, "src/app/actions.ts"],
    [RuleId.LimitPublic, "src/app/actions.ts"],
    [RuleId.LimitCost, "src/app/api/summarize/route.ts"],
    [RuleId.RlsOff, "supabase/migrations/0001_init.sql"],
    [RuleId.PolicyOpen, "supabase/migrations/0001_init.sql"],
    [RuleId.RlsOff, "supabase/migrations/0002_tags.sql"],
    [RuleId.WriteOpen, "supabase/functions/send-invite/index.ts"],
    [RuleId.InputUnchecked, "supabase/functions/send-invite/index.ts"],
    [RuleId.LimitPublic, "supabase/functions/send-invite/index.ts"],
  ],
};
