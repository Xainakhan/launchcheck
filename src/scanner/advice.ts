import type { CheckId, Finding, Hit, Place, RuleId, Severity } from "./types";

interface Advice {
  check: CheckId;
  severity: Severity;
  title: (n: number) => string;
  what: string;
  steps: string[];
  /** The task for the AI coding tool. The list of places is added below it. */
  ask: string;
  rules: string[];
}

const s = (n: number, one: string, many: string) => (n === 1 ? one : many.replace("#", String(n)));

const ADVICE: Record<RuleId, Advice> = {
  "live-key": {
    check: "keys",
    severity: "critical",
    title: (n) => s(n, "A secret key is written in your code", "# secret keys are written in your code"),
    what: "Your repo is public, so anyone can copy this key and use it as if they were you. Bots look for keys like this within minutes. They could run up your bill or read your data.",
    steps: [
      "Go to the service the key belongs to and create a new key. Then delete the old one. Do this first, because removing it from the code does not switch it off.",
      "Put the new key in your hosting provider's environment variables, not in a file you commit.",
      "Paste the prompt below into your AI coding tool so the code reads the key from there.",
    ],
    ask: "Secret keys are hardcoded in this project. Move each one to a server-side environment variable.",
    rules: [
      "Read each value from process.env (or this language's equivalent) and only in code that runs on the server.",
      "If browser code needs the service, add a server route that makes the call instead of sending the key to the browser.",
      "Add .env and .env.* to .gitignore, but keep .env.example with empty values.",
      "Do not print or repeat the old key values anywhere, including in comments.",
    ],
  },
  "env-file": {
    check: "keys",
    severity: "high",
    title: () => "Your private settings file is saved in the repo",
    what: "A .env file is where apps keep passwords and keys. Yours was uploaded with the code, so anyone can open it.",
    steps: ["Replace every password and key in the file with a new one at the service it came from.", "Remove the file from the repo with the prompt below.", "Add the new values in your hosting provider's settings."],
    ask: "A .env file with real values is committed to this repo. Stop tracking it.",
    rules: ["Run git rm --cached on the file so my local copy stays.", "Add .env and .env.* to .gitignore, but keep .env.example.", "Create .env.example with the same names and empty values."],
  },
  "browser-secret": {
    check: "keys",
    severity: "high",
    title: (n) => s(n, "A secret is named so that it gets sent to every visitor", "# secrets are named so that they get sent to every visitor"),
    what: "Names starting with NEXT_PUBLIC_, VITE_ and similar are copied into the page. Anyone can read them in their browser, even if your repo is private.",
    steps: ["Create a new key at the service, because the current one may already have been seen.", "Use the prompt below to rename the setting and move the work to the server.", "Update the name in your hosting provider's settings."],
    ask: "These environment variables hold secrets but have a prefix that exposes them to the browser. Make them server-only.",
    rules: ["Remove the public prefix from each name and update every place that uses it.", "Move any code that uses them into a server route or server action, and have the page call that.", "Check that no client component imports a file that reads them."],
  },
  "google-key": {
    check: "keys",
    severity: "medium",
    title: (n) => s(n, "A Google key is visible and may not be restricted", "# Google keys are visible and may not be restricted"),
    what: "Some Google keys, such as Firebase and Maps ones, are meant to be seen in the browser. That is fine only if Google knows which sites may use them. Without that, others can use your quota.",
    steps: ["Open Google Cloud Console, then APIs & Services, then Credentials, and choose this key.", "Under Application restrictions, allow only your own website.", "Under API restrictions, allow only the services you use. If Gemini is one of them, make a separate key and keep it on the server."],
    ask: "A Google API key is hardcoded in this project. Work out which Google service each use is for.",
    rules: ["If it is used for Gemini or another paid server API, move it to a server-only environment variable and call the API from a server route.", "If it is for Firebase web or Maps, read it from an environment variable and tell me which restrictions to set in Google Cloud."],
  },
  "possible-secret": {
    check: "keys",
    severity: "medium",
    title: (n) => s(n, "Something that looks like a password is in your code", "# things that look like passwords are in your code"),
    what: "We don't recognise the service, but the name and the random-looking value suggest a password or key. If it is real, anyone can read it.",
    steps: ["Check whether the value is real. If it is made up, you can ignore this.", "If it is real, change it wherever it is used.", "Use the prompt below to move it out of the code."],
    ask: "These lines may contain hardcoded secrets. Check each one, and move real secrets to server-side environment variables.",
    rules: ["Leave harmless values alone and tell me which ones you skipped.", "Do not repeat the secret values in your answer."],
  },
  "admin-open": {
    check: "login",
    severity: "critical",
    title: (n) => s(n, "An admin area opens without logging in", "# admin areas open without logging in"),
    what: "We found no login check here or in front of it. Anyone who guesses the address could use your admin tools.",
    steps: ["Paste the prompt below into your AI coding tool.", "Then open the address in a private browser window. You should be sent away.", "Try again with a normal, non-admin account. That should be refused too."],
    ask: "These admin pages or routes have no login check. Allow only signed-in admins.",
    rules: ["Use the login system this project already has. If there is none, stop and ask me which one to use.", "Check on the server, before any data is read or changed.", "Check that the person is an admin, not only that they are signed in.", "Return 401 when signed out and 403 when signed in without admin rights. Pages should redirect to login."],
  },
  "write-open": {
    check: "login",
    severity: "high",
    title: (n) => s(n, "Anyone can change your data without logging in", "Anyone can change your data in # places without logging in"),
    what: "These addresses add, change or delete data, and we found no login check. Hiding the button in your app does not help, because people can call the address directly.",
    steps: ["Paste the prompt below into your AI coding tool.", "Sign out and try the same action. It should fail.", "Sign in as one user and try to change another user's data. That should fail too."],
    ask: "These routes change data without checking who is calling. Add a login check to each one.",
    rules: ["Use the login system this project already has. If there is none, stop and ask me which one to use.", "Check on the server at the top of each handler and return 401 if nobody is signed in.", "Make sure people can only change records that belong to them. Take the user id from the session, never from the request.", "If a route is meant to be public, leave it and tell me why."],
  },
  "read-open": {
    check: "login",
    severity: "medium",
    title: (n) => s(n, "Data can be read without logging in", "Data can be read without logging in from # places"),
    what: "These addresses return data from your database to anyone who asks. That is fine for something like a public product list, but not for people's details or orders.",
    steps: ["Decide which of these should be public.", "For the rest, paste the prompt below into your AI coding tool.", "Open each address in a private browser window to check it is refused."],
    ask: "These routes return database records without checking who is calling. Protect the ones that return private data.",
    rules: ["For each route, tell me whether the data looks public or private before you change it.", "For private data, require a signed-in user and return only their own records.", "Never return password hashes, tokens or other users' email addresses."],
  },
  "webhook-open": {
    check: "login",
    severity: "high",
    title: (n) => s(n, "Fake messages could be sent to your webhook", "Fake messages could be sent to # of your webhooks"),
    what: "A webhook is how another service, such as Stripe, tells your app that something happened. We found no check that the message is genuine, so someone could pretend a payment went through.",
    steps: ["Find the signing secret in the service's webhook settings.", "Add it to your hosting provider's environment variables.", "Paste the prompt below, then send a test event from the service."],
    ask: "These webhook routes accept messages without checking the sender. Verify the signature first.",
    rules: ["Use the service's official library to verify, with the signing secret from an environment variable.", "Verify against the raw request body, before parsing it.", "Return 400 and do nothing else if the check fails."],
  },
  "page-open": {
    check: "login",
    severity: "medium",
    title: (n) => s(n, "A private-looking page may open without logging in", "# private-looking pages may open without logging in"),
    what: "The address suggests this page is for signed-in people, but we found no login check on it, its layout or in front of it.",
    steps: ["Open the page in a private browser window.", "If you can see it and should not, paste the prompt below into your AI coding tool.", "Check again in the private window."],
    ask: "These pages look private but have no login check. Send signed-out visitors to the login page.",
    rules: ["Use the login system this project already has.", "Check on the server, in the page or a shared layout, not only in the browser.", "Also protect the routes these pages load data from."],
  },
  "rls-off": {
    check: "login",
    severity: "critical",
    title: (n) => s(n, "A Supabase table is open to everyone", "# Supabase tables are open to everyone"),
    what: "Supabase tables can be reached straight from the browser. Row level security is what stops people from reading or changing rows that are not theirs, and it is not switched on in your migration files.",
    steps: ["Open Supabase, then Authentication, then Policies, and see whether the table says RLS is disabled. It may have been switched on there by hand.", "If it is off, paste the prompt below into your AI coding tool and run the new migration.", "Test your app signed out, and as two different users."],
    ask: "These Supabase tables do not have row level security. Write a new migration that switches it on and adds policies.",
    rules: ["Run alter table ... enable row level security for each table.", "Add separate policies for select, insert, update and delete. Let users touch only rows where the owner column equals auth.uid().", "If a table has no owner column, ask me who should see it.", "Do not use using (true) for insert, update or delete.", "Do not edit old migrations."],
  },
  "policy-open": {
    check: "login",
    severity: "high",
    title: (n) => s(n, "A database rule lets people change any row", "# database rules let people change any row"),
    what: "Row level security is on, but this rule says \"always allow\". That is almost the same as having no rule.",
    steps: ["Decide who should be able to change this data.", "Paste the prompt below into your AI coding tool and run the new migration.", "Sign in as one user and try to change another user's row."],
    ask: "These Supabase policies use (true), so they allow everyone. Replace them in a new migration.",
    rules: ["Drop each policy and create one that compares the owner column with auth.uid().", "Set both using and with check on update policies.", "If a table has no owner column, ask me who should be able to change it."],
  },
  "firebase-open": {
    check: "login",
    severity: "critical",
    title: () => "Your Firebase database lets anyone write to it",
    what: "The Firebase rules allow writing with no condition, or with only a date. Anyone could change or delete everything.",
    steps: ["Paste the prompt below into your AI coding tool.", "Test the new rules in the Firebase console under Rules, then Rules Playground.", "Publish them."],
    ask: "These Firebase security rules allow anyone to write. Rewrite them.",
    rules: ["Require request.auth != null for every write.", "Let users touch only documents where the owner id equals request.auth.uid.", "Check the fields and types of the data being written.", "Block everything that is not listed."],
  },
  "sql-injection": {
    check: "input",
    severity: "high",
    title: (n) => s(n, "A database command may be open to tampering", "# database commands may be open to tampering"),
    what: "A value is joined straight into the text of a database command. If that value can come from a visitor, they can type something that changes the command, and read or delete your data.",
    steps: ["Paste the prompt below into your AI coding tool.", "Check that the page or feature still works.", "Type a single quote ( ' ) into the related form. You should not see a database error."],
    ask: "These SQL queries are built by joining text. Rewrite them as parameterized queries.",
    rules: ["Pass every value as a parameter, never inside the SQL text.", "If a table or column name has to vary, choose it from a fixed list in the code.", "Keep the results the same."],
  },
  "body-passthrough": {
    check: "input",
    severity: "high",
    title: (n) => s(n, "Visitors can set fields you did not mean to allow", "Visitors can set fields you did not mean to allow in # places"),
    what: "Whatever is sent gets saved as it is. Someone could add an extra field, such as \"role: admin\" or \"price: 0\", and your app would store it.",
    steps: ["Paste the prompt below into your AI coding tool.", "Read the list of allowed fields it adds, and remove anything users should not control."],
    ask: "These handlers save the whole request to the database. Accept only the fields that are allowed.",
    rules: ["Validate the request with a strict zod schema (or the validation library already used here).", "Save only the validated fields, listed by name.", "Never accept role, isAdmin, price, userId or similar from the request. Set those on the server.", "Return 400 with a short message when the data is wrong."],
  },
  "input-unchecked": {
    check: "input",
    severity: "medium",
    title: (n) => s(n, "Input is saved without being checked", "Input is saved without being checked in # places"),
    what: "We found no check on what people send before it is stored. Wrong or huge values can break pages, fill your database, or cause errors for other people.",
    steps: ["Paste the prompt below into your AI coding tool.", "Try sending an empty form and a very long text. Both should be refused politely."],
    ask: "These handlers store user input without validating it. Add validation.",
    rules: ["Use zod (or the validation library already used here) on the server.", "Set the type, a maximum length, and a range or format for each field.", "Return 400 with a short message when the data is wrong.", "Keep any checks in the browser, but do not rely on them."],
  },
  "limit-login": {
    check: "input",
    severity: "high",
    title: (n) => s(n, "Passwords or codes can be guessed without limit", "Passwords or codes can be guessed without limit in # places"),
    what: "We found no limit on how often someone can try. A program could test thousands of passwords or codes, or send endless reset emails.",
    steps: ["Paste the prompt below into your AI coding tool.", "Try a wrong password several times. You should be asked to wait."],
    ask: "These login-related routes have no rate limit. Add one.",
    rules: ["Allow about 5 tries per 15 minutes, counted by IP address and by account.", "Return 429 with a Retry-After header when the limit is reached.", "If this runs on serverless hosting, keep the counts in a shared store such as Redis, because memory is not shared between servers.", "Give the same error whether or not the account exists."],
  },
  "limit-cost": {
    check: "input",
    severity: "high",
    title: (n) => s(n, "Someone could run up your bill", "Someone could run up your bill from # places"),
    what: "Each call here costs you money, because it uses an AI model or sends a message. We found no limit on how often it can be called.",
    steps: ["Set a monthly spending cap at the AI or email provider today. It takes a minute and protects you straight away.", "Paste the prompt below into your AI coding tool.", "Call the feature many times quickly. You should be asked to wait."],
    ask: "These routes call a paid service with no rate limit. Add one.",
    rules: ["Limit per signed-in user, or per IP address when nobody is signed in.", "Also set a maximum input length and, for AI calls, a maximum output size.", "Return 429 with a Retry-After header when the limit is reached.", "If this runs on serverless hosting, keep the counts in a shared store such as Redis, because memory is not shared between servers."],
  },
  "limit-public": {
    check: "input",
    severity: "medium",
    title: (n) => s(n, "A public form can be flooded", "# public forms or routes can be flooded"),
    what: "Anyone can send to this address as often as they like. A bot could fill your database with junk.",
    steps: ["Paste the prompt below into your AI coding tool.", "Submit many times quickly. You should be asked to wait."],
    ask: "These public routes write to the database with no rate limit. Add one.",
    rules: ["Limit by IP address and return 429 with a Retry-After header.", "If this runs on serverless hosting, keep the counts in a shared store such as Redis, because memory is not shared between servers.", "Suggest a bot check, such as Cloudflare Turnstile, if this is a public form."],
  },
};

const RANK: Record<Severity, number> = { critical: 0, high: 1, medium: 2 };

/** File names come from the scanned repo, so keep them to one plain line before they go into a prompt. */
const plain = (text: string) => text.replace(/[^\x20-\x7E\u00A0-\uFFFF]|[`\u2028\u2029]/g, "").slice(0, 200);

export function buildPrompt(id: RuleId, places: Place[]): string {
  const a = ADVICE[id];
  const shown = places.slice(0, 25).map((p) => `- ${plain(p.file)}:${p.line} (${plain(p.label)})`);
  if (places.length > 25) shown.push(`- and ${places.length - 25} more places like these. Search the project for them.`);
  return [a.ask, "", "Where:", ...shown, "", "Rules:", ...a.rules.map((r) => `- ${r}`), "- Change only what this needs. When you finish, list the files you changed and tell me how to test it."].join("\n");
}

export function explain(hits: Hit[]): Finding[] {
  const groups = new Map<RuleId, Place[]>();
  for (const { rule, ...place } of hits) groups.set(rule, [...(groups.get(rule) ?? []), place]);
  return [...groups]
    .map(([id, places]): Finding => {
      const a = ADVICE[id];
      places.sort((x, y) => (x.file < y.file ? -1 : x.file > y.file ? 1 : x.line - y.line));
      return { id, check: a.check, severity: a.severity, title: a.title(places.length), what: a.what, steps: a.steps, prompt: buildPrompt(id, places), places };
    })
    .sort((x, y) => RANK[x.severity] - RANK[y.severity] || y.places.length - x.places.length);
}
