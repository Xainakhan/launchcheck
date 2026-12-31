import { isExampleEnv, isTestPath, lineAt } from "./paths";
import { RuleId, type Files, type Hit } from "./types";

const SUPABASE_SERVICE_ROLE = "service_role";
const PRIVATE_KEY = "Private key";
const REMOVED_SECRET = "[secret removed]";
const REMOVED_VALUE = '"[long value removed]"';
/** Characters of a found key that may be shown. */
const VISIBLE_CHARS = 6;
/** Bits per character. Random keys score above this, ordinary words below it. */
const RANDOM_ENTROPY = 3.5;

const PROVIDERS: { name: string; re: RegExp }[] = [
  { name: "Anthropic key", re: /\bsk-ant-[A-Za-z0-9_-]{24,}/g },
  { name: "OpenRouter key", re: /\bsk-or-v1-[a-f0-9]{40,}/g },
  { name: "OpenAI key", re: /\bsk-(?:proj|svcacct|admin)-[A-Za-z0-9_-]{24,}/g },
  { name: "OpenAI key", re: /\bsk-[A-Za-z0-9]{40,}\b/g },
  { name: "Stripe live key", re: /\b[sr]k_live_[A-Za-z0-9]{16,}/g },
  { name: "Stripe webhook secret", re: /\bwhsec_[A-Za-z0-9+/]{24,}/g },
  { name: "AWS access key", re: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: "GitHub token", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})/g },
  { name: "Slack token", re: /\bxox[abprs]-[A-Za-z0-9-]{20,}/g },
  { name: "SendGrid key", re: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{30,}/g },
  { name: "Resend key", re: /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/g },
  { name: "Groq key", re: /\bgsk_[A-Za-z0-9]{40,}/g },
  { name: "Replicate token", re: /\br8_[A-Za-z0-9]{30,}/g },
  { name: "Hugging Face token", re: /\bhf_[A-Za-z0-9]{30,}/g },
  { name: "Supabase secret key", re: /\bsb_secret_[A-Za-z0-9_-]{20,}/g },
  {
    name: PRIVATE_KEY,
    re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----(?:\\n|\s)+[A-Za-z0-9+/=]{40,}/g,
  },
];

const JWT = /\beyJ[A-Za-z0-9_-]{10,}\.(eyJ[A-Za-z0-9_-]{10,})\.[A-Za-z0-9_-]{20,}/g;
const DB_URL = /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|rediss?):\/\/([^\s:@/'"`]*):([^\s@/'"`]+)@([^\s/'"`:?]+)/g;
const GOOGLE = /\bAIza[A-Za-z0-9_-]{35}\b/g;
const PUBLIC_PREFIX = /\b(?:NEXT_PUBLIC|VITE|REACT_APP|EXPO_PUBLIC|NUXT_PUBLIC|PUBLIC|GATSBY)_[A-Z0-9_]+\b/g;
const PUBLIC_IS_BAD =
  /SECRET|SERVICE_ROLE|PRIVATE|PASSWORD|DATABASE_URL|(OPENAI|ANTHROPIC|CLAUDE|GROQ|RESEND|SENDGRID|REPLICATE|OPENROUTER|ELEVENLABS|DEEPSEEK|MISTRAL)\w*(KEY|TOKEN)/;
const ASSIGNMENT =
  /\b([A-Za-z0-9_]*(?:secret|password|passwd|api_?key|access_?token|auth_?token|private_?key)[A-Za-z0-9_]*)["']?\s*[:=]\s*(["'`])([^"'`\s]{12,200})\2/gi;
const PLACEHOLDER =
  /your|example|xxxx|changeme|change[-_]me|placeholder|replace|dummy|sample|insert|\.\.\.|<|\$\{|\{\{|process\.env|import\.meta|1234567|abcdef0|test[-_]?key|redacted|\*{3}/i;

/** Keep enough to recognise the key, never enough to use it. */
export const mask = (secret: string) => `${secret.slice(0, VISIBLE_CHARS)}••••`;

function entropy(s: string): number {
  const counts = new Map<string, number>();
  for (const c of s) counts.set(c, (counts.get(c) ?? 0) + 1);
  let bits = 0;
  for (const n of counts.values()) bits -= (n / s.length) * Math.log2(n / s.length);
  return bits;
}

const looksRandom = (value: string) => /\d/.test(value) && /[a-z]/i.test(value) && entropy(value) >= RANDOM_ENTROPY;

function jwtRole(payload: string): string | null {
  try {
    const data: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data && typeof data === "object" && "role" in data ? String(data.role) : null;
  } catch {
    return null;
  }
}

export function findSecrets(files: Files): Hit[] {
  const hits: Hit[] = [];

  for (const [file, text] of files) {
    const before = hits.length;
    const taken = new Set<string>();
    const add = (rule: Hit["rule"], index: number, label: string, secret?: string) => {
      if (secret) {
        // One key can match several patterns; the first, most specific one wins.
        for (const t of taken) if (t.includes(secret) || secret.includes(t)) return;
        taken.add(secret);
      }
      hits.push({ rule, file, line: lineAt(text, index), label });
    };

    for (const { name, re } of PROVIDERS) {
      for (const m of text.matchAll(re)) {
        if (!PLACEHOLDER.test(m[0])) add(RuleId.LiveKey, m.index, name === PRIVATE_KEY ? name : `${name} ${mask(m[0])}`, m[0]);
      }
    }
    for (const m of text.matchAll(JWT)) {
      // Supabase "anon" keys are meant to be public. "service_role" skips every access rule.
      if (jwtRole(m[1]!) === SUPABASE_SERVICE_ROLE) add(RuleId.LiveKey, m.index, "Supabase service_role key", m[0]);
    }
    for (const m of text.matchAll(DB_URL)) {
      const [url, , password, host] = m as unknown as [string, string, string, string];
      const local = /^(localhost|127\.0\.0\.1|0\.0\.0\.0|host\.docker\.internal|[a-z_-]+)$/i.test(host);
      if (!local && !PLACEHOLDER.test(url) && !/^(password|pass|pwd|\[.*)$/i.test(password) && !/^[$%{]/.test(password))
        add(RuleId.LiveKey, m.index, `Database address with its password (${host})`, url);
    }
    for (const m of text.matchAll(GOOGLE)) {
      if (!PLACEHOLDER.test(m[0])) add(RuleId.GoogleKey, m.index, `Google key ${mask(m[0])}`, m[0]);
    }

    const names = new Set<string>();
    for (const m of text.matchAll(PUBLIC_PREFIX)) {
      if (PUBLIC_IS_BAD.test(m[0]) && !names.has(m[0]) && !/\.mdx?$/.test(file)) {
        names.add(m[0]);
        add(RuleId.BrowserSecret, m.index, m[0]);
      }
    }

    if (!isTestPath(file) && !isExampleEnv(file) && !/\.(mdx?|txt|ipynb)$/.test(file)) {
      for (const m of text.matchAll(ASSIGNMENT)) {
        const [, name, , value] = m as unknown as [string, string, string, string];
        const lineStart = text.slice(text.lastIndexOf("\n", m.index) + 1, m.index);
        const inComment = /^\s*(\*|\/\/|#|<!--)/.test(lineStart);
        const looksLikeCode = /^(https?:|\/|\.|@)|[()\s]/i.test(value) || /^[a-z]+\d{0,2}([-_.:]+([a-z]+\d{0,2}|\d{1,2}))+$/i.test(value);
        if (looksRandom(value) && !inComment && !looksLikeCode && !PLACEHOLDER.test(value) && !/public|publishable|anon/i.test(name + value))
          add(RuleId.PossibleSecret, m.index + m[0].lastIndexOf(value), `${name} is written into the code`, value);
      }
    }

    // A committed .env holding values nothing above recognised still should not be in the repo.
    if (/(^|\/)\.env(\.[^/]+)?$/.test(file) && !isExampleEnv(file) && hits.length === before) {
      const m = /^\s*(?:export\s+)?(\w*(?:KEY|SECRET|TOKEN|PASSWORD|PASS|DATABASE_URL)\w*)\s*=\s*["']?([^\s"'#]{8,})/m.exec(text);
      if (m && !PLACEHOLDER.test(m[2]!) && !/PUBLIC|PUBLISHABLE|ANON|^VITE_/.test(m[1]!))
        add(RuleId.EnvFile, m.index, `${file.split("/").pop()} is saved in the repo`);
    }
  }
  return hits;
}

/** A whole private key with all its lines, or up to the end of the text when the last line is missing. */
const PRIVATE_KEY_BLOCK = /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)/g;
const keepLines = (removed: string) => REMOVED_SECRET + "\n".repeat(removed.split("\n").length - 1);

/** Blanks out anything that looks like a secret, for code that leaves this server. Line numbers stay the same. */
export function redact(text: string): string {
  let out = text.replace(PRIVATE_KEY_BLOCK, keepLines);
  for (const re of [...PROVIDERS.map((p) => p.re), JWT, DB_URL, GOOGLE]) out = out.replace(re, keepLines);
  out = out.replace(ASSIGNMENT, (whole: string, _name: string, _quote: string, value: string) => whole.replace(value, REMOVED_SECRET));
  return out.replace(/["'`][A-Za-z0-9+/=_-]{32,}["'`]/g, REMOVED_VALUE);
}

const HIDDEN = "••••••••";
/** Files that hold settings, where a value can stand without quotes. */
const SETTINGS_FILE = /(^|\/)(\.env[^/]*|\.npmrc|Dockerfile[^/]*)$|\.(ya?ml|toml|ini|conf|cfg|properties|tfvars|sh|bash)$/i;
const ENV_FILE = /(^|\/)\.env[^/]*$/;
/** The end of a name that says its value is secret. It has a limit, so very long lines stay quick to read. */
const SECRET_NAME = "(?:secret|passw(?:or)?d|passphrase|api_?key|token|private_?key|credential)[A-Za-z0-9_-]{0,60}";
const QUOTED_SECRET = new RegExp(`(${SECRET_NAME}["']?\\s{0,20}[:=]\\s{0,20})(["'\`])(?:(?!\\2)[^\\n])+`, "gi");
const PLAIN_SECRET = new RegExp(`(${SECRET_NAME}[ \\t]{0,20}[:=][ \\t]{0,20})[^\\s"'\`][^\\s]*`, "gi");
/** NAME=value as it is written in settings, even inside a text in code. */
const INLINE_SECRET = /((?:SECRET|PASSWORD|PASSWD|PASS|KEY|TOKEN)[A-Z0-9_]{0,60}=)[^\s"'`\\;&]+/g;
const ENV_VALUE = /^(\s*(?:export\s+)?[\w.-]+\s*=).+$/gm;
const URL_PASSWORD = /(:\/\/[^\s:@/'"`]*:)[^\s@'"`]+(?=@)/g;
const BEARER = /\b(Bearer\s+)[A-Za-z0-9._~+/=-]{8,}/g;
const LONG_VALUE = /[A-Za-z0-9+/=_-]{32,}/g;

/**
 * Hides every value that could be a secret, for code that people see in a report.
 * It hides more than `redact`, because a hidden harmless value costs nothing. Line numbers stay the same.
 */
export function hideSecrets(text: string, file: string): string {
  let out = text.replace(PRIVATE_KEY_BLOCK, (block) => block.replace(/[^\n]+/g, HIDDEN));
  if (ENV_FILE.test(file)) return out.replace(ENV_VALUE, `$1${HIDDEN}`);
  out = out.replace(URL_PASSWORD, `$1${HIDDEN}`);
  for (const re of [...PROVIDERS.map((p) => p.re), JWT, GOOGLE]) out = out.replace(re, mask);
  out = out.replace(QUOTED_SECRET, (_whole, name: string, quote: string) => name + quote + HIDDEN);
  if (SETTINGS_FILE.test(file)) out = out.replace(PLAIN_SECRET, `$1${HIDDEN}`);
  return out
    .replace(INLINE_SECRET, `$1${HIDDEN}`)
    .replace(BEARER, `$1${HIDDEN}`)
    .replace(LONG_VALUE, (value) => (looksRandom(value) ? HIDDEN : value));
}
