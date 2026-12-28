import type { Node } from "@babel/types";
import { chain, lineOf, unwrap, walk, type Module, type Project } from "./code";

/** What a piece of code does, gathered by reading it and the helpers it calls. */
export type Signal =
  | "auth"
  | "signature"
  | "validates"
  | "limits"
  | "readsBody"
  | "dbRead"
  | "dbWrite"
  /** At least one database call does not go through a Supabase client that obeys row level security. */
  | "dbUnguarded"
  | "ai"
  | "sends"
  | "rejects"
  | "passthrough"
  | "password";

export type Signals = Set<Signal>;

const AUTH_NAME = new RegExp(
  "^(auth|authenticate|authorize|protect|getServerSession|unstable_getServerSession|getSession|getUser|getClaims|currentUser|getAuth|" +
    "getToken|jwtVerify|verifyIdToken|verifySessionCookie|withAuth|validateRequest|getServerAuthSession|getCurrentUser|getAuthUser|" +
    "getAuthenticatedUser|getKindeServerSession|getLoggedInUser|getCurrentSession|isAuthenticated|isLoggedIn|isAdmin|useSession|useUser|useAuth|" +
    "bearerAuth|basicAuth|expressjwt|withApiAuthRequired|withPageAuthRequired|authMiddleware|(?:admin|protected|authed|private|authenticated)(?:Action|Procedure|Client)?)$" +
    "|^(?:require|ensure|assert|verify|check|with|must|validate|protect|authenticate|authorize)(?:Current|Authed|Authenticated|SignedIn|LoggedIn|Valid)*(?:User|Auth|Authentication|Session|AccessToken|IdToken|AuthToken|Token|Jwt|JWT|Admin|Login|LoggedIn|SignedIn|Permissions?|Role|ApiKey|Access|Owner|Ownership|CronSecret|Secret|Request)$",
);
const JSX_AUTH = /^(?:Auth|Protected|Private|Require|SignedIn|AdminOnly|AdminRoute|Authenticated)\w*$|Guard$/;
const LIMIT_NAME = /rate_?limit|throttl|limiter|slow_?down|arcjet|^aj\b|turnstile|captcha|botid/i;
const DB_ROOT = /(?:^|\.)(prisma\w*|db|database|tx|trx|supabase\w*|createClient|createServerClient|createAdminClient|get(?:Db|Prisma|Supabase)\w*|sql|knex|pool|firestore|adminDb|mongoose|convex|ctx\.db|drizzle)(?=\.)/i;
const DB_WRITE = /\.(create|createMany|createManyAndReturn|insert|insertOne|insertMany|insertInto|update|updateOne|updateMany|updateTable|upsert|delete|deleteOne|deleteMany|deleteFrom|findByIdAndUpdate|findByIdAndDelete|findOneAndUpdate|findOneAndDelete|save|set|add|rpc|deleteUser|\$executeRaw\w*)(?=\.|$)/;
const MODEL_CALL = /^[A-Z]\w+\.(find|findOne|findById|findAll|findByPk|create|insertMany|updateOne|updateMany|deleteOne|deleteMany|findByIdAndUpdate|findByIdAndDelete|findOneAndUpdate|destroy|aggregate)$/;
const NOT_MODEL = /^(Object|Array|Promise|Map|Set|Math|JSON|Number|String|Date|Reflect|Response|NextResponse)\./;
const AI_CALL = /(?:^|\.)(generateText|streamText|generateObject|streamObject|generateImage|generateContent|generateContentStream)$|\bchat\.completions\.(create|parse|stream)$|\bresponses\.(create|parse|stream)$|(?:anthropic|claude|beta)\w*\.messages\.(create|stream|parse)$|\bimages\.(generate|edit)$|replicate\.(run|predictions\.create)$|\baudio\.\w+\.create$/i;
const AI_HOST = /api\.(openai|anthropic|groq|mistral|deepseek|replicate|elevenlabs|together|x)\.(com|ai|io|xyz)|openrouter\.ai\/api|generativelanguage\.googleapis\.com/;
const SEND_CALL = /(?:emails?\.send|batch\.send|sendMail|sgMail\.send\w*|twilio\w*\.messages\.create|^send\w*(?:Email|Mail|Sms|SMS|Otp|OTP|Code)\w*)$/;
const SCHEMA_CALL = /\.(parse|safeParse|parseAsync|safeParseAsync|validateAsync|validateSync)$/;
const NOT_SCHEMA = /^(JSON|Date|qs|querystring|url|URL|path|cookie|marked|Papa|semver|superjson|SuperJSON|devalue)\.|^(chat|openai|client)\./;
const REQUEST = /^(?:c\.|ctx\.|context\.)?(?:_?req(?:uest)?)(?:\.raw)?\.(json|formData|text|body|parseBody|valid)$/;

export const isAuthName = (name: string) => AUTH_NAME.test(name);

const isBodyRead = (node: Node | null | undefined): boolean => {
  if (!node) return false;
  const inner = unwrap(node);
  if (/^Object\.fromEntries$/.test(chain(inner)) && inner.type === "CallExpression") return inner.arguments.some((a) => isBodyRead(a as Node));
  return REQUEST.test(chain(inner));
};

interface Options {
  /** Names standing on their own count too: `app.post("/x", requireAuth, handler)`. */
  names?: boolean;
}

export function collect(project: Project, m: Module, root: Node, opts: Options = {}): Signals {
  const found: Signals = new Set();
  const seen = new Set<Node>();
  const db = { rls: 0, other: 0 };

  const visitName = (name: string) => {
    if (LIMIT_NAME.test(name)) found.add("limits");
    if (AUTH_NAME.test(name)) found.add("auth");
  };

  const read = (node: Node, module: Module, depth: number) => {
    if (seen.has(node)) return;
    seen.add(node);
    const bodyVars = new Set<string>();

    const follow = (name: string) => {
      if (depth === 0 || !name || name.includes("?")) return;
      const target = project.lookup(module, name.split(".").slice(0, 2).join("."));
      if (target && target.node !== node) read(target.node, target.module, depth - 1);
    };

    walk(node, (n, parents) => {
      switch (n.type) {
        case "VariableDeclarator":
          if (n.id.type === "Identifier" && isBodyRead(n.init)) bodyVars.add(n.id.name);
          return;

        case "CallExpression":
        case "OptionalCallExpression":
        case "NewExpression": {
          const name = chain(n.callee as Node);
          const last = name.split(".").pop() ?? "";
          visitName(last);
          if (LIMIT_NAME.test(name)) found.add("limits");
          if (/^(jwt|jsonwebtoken|jose)\.verify$/i.test(name)) found.add("auth");
          if (/^(redirect|notFound|forbidden|unauthorized)$/.test(last) || /\.(redirect|protect|sendStatus)$/.test(name)) found.add("rejects");
          if (/constructEvent(Async)?$|timingSafeEqual$|createHmac$|(webhook|wh)\w*\.verify$|verif\w*(signature|webhook)|webhooks\.unwrap$/i.test(name)) {
            found.add("signature");
            found.add("auth");
          }
          if (/\.(schema|inputSchema|input|inputValidator)(\.|$)/.test(name) || (SCHEMA_CALL.test(name) && !NOT_SCHEMA.test(name)) || /^(zValidator|sValidator|validationResult|checkSchema|celebrate|plainToInstance|validate(?!Request$)\w*|parseWithZod)$/.test(last))
            found.add("validates");
          if (REQUEST.test(name)) found.add("readsBody");
          if (AI_CALL.test(name)) found.add("ai");
          if (SEND_CALL.test(name)) found.add("sends");
          // Only shows that a cookie is looked at, not that it is verified.
          if (/cookies(\.\w+)*\.get$/.test(name) && n.arguments[0]?.type === "StringLiteral" && /session|token|auth|jwt/i.test(n.arguments[0].value)) found.add("auth");
          if (/bcrypt\w*\.compare\w*$|argon2\w*\.verify$|verifyPassword$|comparePassword\w*$|signInWithPassword$/i.test(name)) found.add("password");
          if (last === "fetch") {
            const url = n.arguments[0] as Node | undefined;
            if (url && AI_HOST.test(module.text.slice(url.start ?? 0, url.end ?? 0))) found.add("ai");
          }

          // Only look at the outermost call of a chain, so supabase.from("x").insert() counts once.
          const parent = parents[parents.length - 1];
          const inner = parent?.type === "MemberExpression" && parent.object === n;
          const isDb = DB_ROOT.test(name) && !/\.auth\.(?!admin)|\.storage\.|\$(connect|disconnect)$|^(createClient|supabase\w*|db|sql|pool)$/.test(name) && !name.endsWith(".end");
          const newModel = n.type === "NewExpression" && /(^|\/)models?(\/|$)/i.test(module.imports.get(name)?.spec ?? "");
          const isModel = newModel || (MODEL_CALL.test(name) && !NOT_MODEL.test(name));
          if (!inner && (isDb || isModel)) {
            const first = n.arguments[0] as Node | undefined;
            const sqlText = first ? module.text.slice(first.start ?? 0, first.end ?? 0) : "";
            const isRaw = /\.(query|execute|raw|unsafe|run|exec)$/.test(name);
            const writes = isRaw ? /\b(insert|update|delete|drop|alter)\b/i.test(sqlText) : DB_WRITE.test(name) || (isModel && !/\.(find\w*|aggregate)$/.test(name)) || /findBy\w+And(Update|Delete)$/.test(name);
            found.add(writes ? "dbWrite" : "dbRead");
            /supabase|createClient|createServerClient/i.test(name) && !/admin|service/i.test(name) ? db.rls++ : db.other++;
            if (writes) {
              walk(n, (a, up) => {
                const wholeBody = (a.type === "Identifier" && bodyVars.has(a.name)) || (a.type === "MemberExpression" && /^req(uest)?\.body$/.test(chain(a)));
                const p = up[up.length - 1];
                if (wholeBody && p && !(p.type === "MemberExpression" && p.object === a) && !(p.type === "ObjectProperty" && p.key === a && !p.shorthand)) {
                  if (p.type === "SpreadElement" || p.type === "CallExpression" || p.type === "NewExpression" || (p.type === "ObjectProperty" && /^(data|set|\$set)$/.test(chain(p.key as Node)))) found.add("passthrough");
                }
              });
            }
          }
          follow(name);
          // Wrappers such as withAuth(handler) or rateLimited(handler).
          for (const a of n.arguments) if (a.type === "Identifier") {
            const target = module.defs.get(a.name) ?? null;
            if (target && /Function/.test(target.type)) follow(a.name);
          }
          return;
        }

        case "TaggedTemplateExpression": {
          const name = chain(n.tag as Node);
          if (/(^|\.)(sql|\$queryRaw|\$executeRaw)$/.test(name) && !/^\s*$/.test(n.quasi.quasis[0]?.value.raw ?? "")) {
            found.add(/^\s*(insert|update|delete|with[\s\S]*\b(insert|update|delete)\b)/i.test(n.quasi.quasis[0]!.value.raw) ? "dbWrite" : "dbRead");
            db.other++;
          }
          return;
        }

        case "MemberExpression":
        case "OptionalMemberExpression": {
          const name = chain(n);
          if (REQUEST.test(name)) found.add("readsBody");
          if (/^(req|request|ctx|c|context|event\.locals|locals|res\.locals)\.(user|session|auth|userId)$/.test(name)) found.add("auth");
          return;
        }

        case "BinaryExpression": {
          // `header !== process.env.CRON_SECRET` is a real, if simple, check.
          const text = module.text.slice(n.start ?? 0, n.end ?? 0);
          if (/^[!=]==?$/.test(n.operator) && /(process\.env|\benv)\.\w*(SECRET|KEY|TOKEN|PASSWORD)/.test(text)) found.add("auth");
          if (/^typeof (body|data|input|\w+)\b/.test(text) && /["'](string|number|object|boolean)["']/.test(text)) found.add("validates");
          return;
        }

        case "NumericLiteral":
          if ((n.value === 401 || n.value === 403) && parents.length) found.add("rejects");
          return;

        case "JSXOpeningElement": {
          const name = n.name.type === "JSXIdentifier" ? n.name.name : "";
          if (/^[A-Z]/.test(name)) {
            if (JSX_AUTH.test(name)) found.add("auth");
            follow(name);
          }
          return;
        }

        case "Identifier":
          // `const user = auth(...)` is handled above; this covers names passed as middleware.
          if (opts.names && n === root) visitName(n.name);
          return;
      }
    });
  };

  const start = unwrap(root);
  if (opts.names && start.type === "MemberExpression") visitName(chain(start).split(".").pop() ?? "");
  read(start, m, 3);
  if (start.type === "Identifier" || start.type === "MemberExpression") {
    const target = project.lookup(m, chain(start));
    if (target) read(target.node, target.module, 3);
  }
  if (db.other > 0) found.add("dbUnguarded");
  return found;
}

export interface SqlHit {
  line: number;
}

/** Text glued into a SQL statement. Tagged templates (sql`...`) are safe and skipped. */
export function gluedSql(m: Module): SqlHit[] {
  const hits: SqlHit[] = [];
  const SQL = /^\s*(select\b[\s\S]*\bfrom\b|insert\s+into\b|update\s+\S+\s+set\b|delete\s+from\b)/i;
  const harmless = (e: Node, before: string) => {
    const name = chain(e);
    const def = e.type === "Identifier" ? m.defs.get(e.name) : undefined;
    // Fixed values, and helpers that take nothing in, cannot carry what a visitor typed.
    if (def && (/Literal$/.test(def.type) ? def.type !== "TemplateLiteral" || def.expressions.length === 0 : def.type === "CallExpression" && def.arguments.length === 0 && !/req|param|input|body/i.test(chain(def)))) return true;
    return /\$$/.test(before) || /^[A-Z][A-Z0-9_]*$/.test(name) || /(placeholders?|columns?|fields|table\w*|schema|where\w*|clauses?|orderBy|conditions?)$|\.join$|escape/i.test(name) || e.type === "NumericLiteral";
  };
  walk(m.ast, (n, parents) => {
    const parent = parents[parents.length - 1];
    if (n.type === "TemplateLiteral" && n.expressions.length && parent?.type !== "TaggedTemplateExpression") {
      const full = n.quasis.map((q) => q.value.raw).join("x");
      if (SQL.test(full) && n.expressions.some((e, i) => !harmless(e as Node, n.quasis[i]!.value.raw))) hits.push({ line: lineOf(n) });
    } else if (n.type === "BinaryExpression" && n.operator === "+" && parent?.type !== "BinaryExpression") {
      let left: Node = n;
      const parts: Node[] = [];
      while (left.type === "BinaryExpression") {
        parts.unshift(left.right);
        left = left.left as Node;
      }
      const literals = [left, ...parts].map((p) => (p.type === "StringLiteral" ? p.value : "x")).join("");
      if (left.type === "StringLiteral" && SQL.test(literals) && parts.some((p) => p.type !== "StringLiteral" && !harmless(p, ""))) hits.push({ line: lineOf(n) });
    }
  });
  return hits;
}
