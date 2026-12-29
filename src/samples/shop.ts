import { fake } from "./keys";
import { RuleId } from "@/scanner/types";
import type { Sample } from "./types";

/** A small Next.js shop with problems planted next to safe versions of the same thing. Also shown as the example report. */
export const shop: Sample = {
  name: "Next.js shop",
  files: {
    "package.json": `{ "dependencies": { "next": "16", "openai": "6", "stripe": "20" } }`,
    "README.md": "Set OPENAI_API_KEY=your-key-here and NEXT_PUBLIC_STRIPE_SECRET_KEY is not a thing you should use.",
    ".env.example": "OPENAI_API_KEY=\nDATABASE_URL=postgres://user:password@localhost:5432/app\n",
    "lib/ai.ts": `import OpenAI from "openai";

export const openai = new OpenAI({
  apiKey: "${fake.openai}",
});
`,
    "lib/db.ts": `import { PrismaClient } from "@prisma/client";
export const prisma = new PrismaClient();
`,
    "lib/session.ts": `import { cookies } from "next/headers";
import { jwtVerify } from "jose";

export async function requireUser() {
  const token = (await cookies()).get("session")?.value;
  if (!token) throw new Error("401");
  const { payload } = await jwtVerify(token, new TextEncoder().encode(process.env.SESSION_SECRET));
  return { id: String(payload.sub), role: String(payload.role) };
}
`,
    "lib/limit.ts": `import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
export const ratelimit = new Ratelimit({ redis: Redis.fromEnv(), limiter: Ratelimit.slidingWindow(5, "15 m") });
`,
    "components/Checkout.tsx": `"use client";
import { loadStripe } from "@stripe/stripe-js";
const stripe = loadStripe("${fake.stripePublishable}");
const secret = process.env.NEXT_PUBLIC_STRIPE_SECRET_KEY;
export function Checkout() {
  return <button onClick={() => stripe}>Pay {secret ? "now" : ""}</button>;
}
`,
    "app/layout.tsx": `export default function Layout({ children }) { return <html><body>{children}</body></html>; }`,
    "app/page.tsx": `export default function Home() { return <h1>Shop</h1>; }`,
    "app/admin/page.tsx": `import { prisma } from "@/lib/db";

export default async function AdminPage() {
  const orders = await prisma.order.findMany();
  return <ul>{orders.map((o) => <li key={o.id}>{o.email}</li>)}</ul>;
}
`,
    "app/account/page.tsx": `import { requireUser } from "@/lib/session";
export default async function Account() {
  const user = await requireUser();
  return <p>Hello {user.id}</p>;
}
`,
    "app/api/products/route.ts": `import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { z } from "zod";

const Product = z.object({ name: z.string().max(100), price: z.number().positive() }).strict();

export async function POST(req: Request) {
  const user = await requireUser();
  if (user.role !== "admin") return new Response(null, { status: 403 });
  const product = Product.parse(await req.json());
  return Response.json(await prisma.product.create({ data: product }));
}
`,
    "app/api/orders/route.ts": `import { prisma } from "@/lib/db";

export async function GET() {
  return Response.json(await prisma.order.findMany());
}

export async function POST(req: Request) {
  const body = await req.json();
  const order = await prisma.order.create({ data: body });
  return Response.json(order);
}
`,
    "app/api/orders/[id]/route.ts": `import { prisma } from "@/lib/db";

export async function DELETE(_req: Request, { params }) {
  const { id } = await params;
  await prisma.order.delete({ where: { id } });
  return new Response(null, { status: 204 });
}
`,
    "app/api/chat/route.ts": `import { openai } from "@/lib/ai";
import { requireUser } from "@/lib/session";

export async function POST(req: Request) {
  await requireUser();
  const { messages } = await req.json();
  const reply = await openai.chat.completions.create({ model: "gpt-5", messages });
  return Response.json(reply);
}
`,
    "app/api/login/route.ts": `import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { z } from "zod";

const Login = z.object({ email: z.string().email(), password: z.string().max(200) });

export async function POST(req: Request) {
  const { email, password } = Login.parse(await req.json());
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return new Response(null, { status: 401 });
  return Response.json({ ok: true });
}
`,
    "app/api/contact/route.ts": `import { prisma } from "@/lib/db";
import { ratelimit } from "@/lib/limit";
import { z } from "zod";

const Message = z.object({ email: z.string().email(), text: z.string().max(2000) });

export async function POST(req: Request) {
  const { success } = await ratelimit.limit(req.headers.get("x-forwarded-for") ?? "unknown");
  if (!success) return new Response(null, { status: 429 });
  const message = Message.parse(await req.json());
  await prisma.message.create({ data: message });
  return new Response(null, { status: 201 });
}
`,
    "app/api/search/route.ts": `import { pool } from "@/lib/pool";
import { requireUser } from "@/lib/session";

export async function GET(req: Request) {
  await requireUser();
  const q = new URL(req.url).searchParams.get("q");
  const { rows } = await pool.query(\`SELECT id, name FROM products WHERE name LIKE '%\${q}%'\`);
  return Response.json(rows);
}
`,
    "app/api/webhooks/stripe/route.ts": `import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const event = await req.json();
  if (event.type === "checkout.session.completed") {
    await prisma.order.update({ where: { id: event.data.object.metadata.orderId }, data: { paid: true } });
  }
  return Response.json({ received: true });
}
`,
    "app/api/health/route.ts": `export async function GET() { return Response.json({ ok: true }); }`,
  },
  planted: [
    [RuleId.LiveKey, "lib/ai.ts"],
    [RuleId.BrowserSecret, "components/Checkout.tsx"],
    [RuleId.AdminOpen, "app/admin/page.tsx"],
    [RuleId.ReadOpen, "app/api/orders/route.ts"],
    [RuleId.WriteOpen, "app/api/orders/route.ts"],
    [RuleId.BodyPassthrough, "app/api/orders/route.ts"],
    [RuleId.LimitPublic, "app/api/orders/route.ts"],
    [RuleId.WriteOpen, "app/api/orders/[id]/route.ts"],
    [RuleId.LimitPublic, "app/api/orders/[id]/route.ts"],
    [RuleId.LimitCost, "app/api/chat/route.ts"],
    [RuleId.LimitLogin, "app/api/login/route.ts"],
    [RuleId.SqlInjection, "app/api/search/route.ts"],
    [RuleId.WebhookOpen, "app/api/webhooks/stripe/route.ts"],
  ],
};
