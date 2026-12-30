import { fake } from "./keys";
import { RuleId } from "@/scanner/types";
import type { Sample } from "./types";

/** Clerk, Drizzle, wrappers, the pages folder and re-exported handlers: less tidy code. */
export const booking: Sample = {
  name: "Clerk + Drizzle booking app",
  files: {
    "proxy.ts": `import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
const isPublicRoute = createRouteMatcher(["/", "/sign-in(.*)", "/api/slots(.*)", "/api/webhooks(.*)"]);
export default clerkMiddleware(async (auth, req) => {
  if (!isPublicRoute(req)) await auth.protect();
});
export const config = { matcher: ["/((?!.*\\\\..*|_next).*)", "/(api|trpc)(.*)"] };
`,
    "db/index.ts": `import { drizzle } from "drizzle-orm/neon-http";
export const db = drizzle("${fake.postgres}");
`,
    "lib/mail.ts": `import { Resend } from "resend";
const resend = new Resend(process.env.RESEND_API_KEY);
export const sendConfirmation = async (to: string) => resend.emails.send({ from: "a@b.co", to, subject: "Booked" });
`,
    "lib/http.ts": `import { auth } from "@clerk/nextjs/server";
export const signedIn = (handler) => async (req, ctx) => {
  const { userId } = await auth();
  if (!userId) return Response.json({ error: "Sign in" }, { status: 401 });
  return handler(req, { ...ctx, userId });
};
`,
    "app/dashboard/page.tsx": `export default function Page() { return <h1>Bookings</h1>; }`,
    "app/api/slots/route.ts": `import { db } from "@/db";
import { slots } from "@/db/schema";
export async function GET() { return Response.json(await db.select().from(slots)); }
export async function PUT(req) {
  const { id, taken } = await req.json();
  await db.update(slots).set({ taken }).where(eq(slots.id, id));
  return Response.json({ ok: true });
}
`,
    "app/api/bookings/route.ts": `export { createBooking as POST } from "@/server/bookings";`,
    "server/bookings.ts": `import { db } from "@/db";
import { bookings } from "@/db/schema";
import { sendConfirmation } from "@/lib/mail";
import { signedIn } from "@/lib/http";
export const createBooking = signedIn(async (req, { userId }) => {
  const { slotId, email } = await req.json();
  await db.insert(bookings).values({ slotId, userId });
  await sendConfirmation(email);
  return Response.json({ ok: true });
});
`,
    "app/api/webhooks/clerk/route.ts": `import { Webhook } from "svix";
import { db } from "@/db";
import { users } from "@/db/schema";
export async function POST(req) {
  const wh = new Webhook(process.env.CLERK_WEBHOOK_SECRET);
  const event = wh.verify(await req.text(), Object.fromEntries(req.headers));
  await db.insert(users).values({ id: event.data.id });
  return new Response("ok");
}
`,
    "pages/api/legacy/export.js": `import { db } from "../../../db";
import { bookings } from "../../../db/schema";
export default async function handler(req, res) {
  const rows = await db.select().from(bookings);
  res.status(200).json(rows);
}
`,
    "lib/config.js": `module.exports = { sessionSecret: "${fake.generic}", region: "eu-west-2", apiKeyName: "x-booking-api-key" };`,
  },
  planted: [
    [RuleId.LiveKey, "db/index.ts"],
    [RuleId.ReadOpen, "app/api/slots/route.ts"],
    [RuleId.WriteOpen, "app/api/slots/route.ts"],
    [RuleId.InputUnchecked, "app/api/slots/route.ts"],
    [RuleId.LimitPublic, "app/api/slots/route.ts"],
    [RuleId.InputUnchecked, "server/bookings.ts"],
    [RuleId.LimitCost, "server/bookings.ts"],
    [RuleId.PossibleSecret, "lib/config.js"],
  ],
};
