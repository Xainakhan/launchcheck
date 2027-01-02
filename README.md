# Launchcheck

Checks whether an app built with AI tools is ready to go online. You paste the link to your GitHub repo and sign in with GitHub. It reads public repos, and private ones that you chose to share. The report lists exposed keys, pages and routes that open without logging in, unchecked input and missing rate limits. Each problem comes with a plain explanation and a prompt to paste into an AI coding tool.

## Run it on your computer

You need Node.js 22 or newer.

```
npm install
npm run dev
```

Open http://localhost:3000. To check your own repos:

1. Create a GitHub App at https://github.com/settings/apps/new with these settings:
   - Homepage URL: `http://localhost:3000`
   - Callback URL: `http://localhost:3000/api/auth/callback`
   - Expire user authorization tokens: on
   - Request user authorization (OAuth) during installation: off
   - Setup URL: `http://localhost:3000`, with "Redirect on update" on
   - Webhook, Active: off
   - Repository permissions, Contents: Read-only. GitHub adds Metadata: Read-only itself. Leave everything else at "No access".
2. On the app's page, copy the client ID and generate a client secret.
3. Copy `.env.example` to `.env.local`.
4. Fill in `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_APP_SLUG` (the last part of the app's address, `github.com/apps/THIS-PART`) and `SESSION_SECRET` (any random text of 32 characters or more). Restart the site.
5. Sign in, press "Choose private repos on GitHub" and pick "Only select repositories".

An older GitHub OAuth app still works for public repos. Leave `GITHUB_APP_SLUG` empty then.

`ANTHROPIC_API_KEY` is optional. With it, Claude rewrites each explanation and prompt to fit the app. Without it, reports use the text in `src/scanner/advice.ts`.

## Put it online (Vercel)

1. Import the GitHub repo in Vercel.
2. Create a second GitHub App for the live address, with the callback `https://YOUR-SITE/api/auth/callback` and the setup URL `https://YOUR-SITE`. Let any account install it if other people will use the site.
3. Add the settings from `.env.example`, including `APP_URL`.
4. Add an Upstash Redis store from the Vercel Marketplace. Without it, rate limits are counted per server and can be passed.
5. Set a monthly spending limit in the Claude Console if you use `ANTHROPIC_API_KEY`.

## Desktop app (works offline)

The app in `desktop` checks a folder on your computer with the same scanner and report. It has no sign-in, sends nothing anywhere and uses the ready-written explanations.

```
npm install
cd desktop
npm install
npm start
```

`npm run package` makes `desktop/release/Launchcheck.exe` for Windows, one file that runs without installing. It is not signed, so Windows may warn about it the first time. `npm test` in `desktop` runs the tests for reading folders.

The website's "Download for Windows" button gets `Launchcheck.exe` from the newest release on GitHub. To publish a new version, open https://github.com/Xainakhan/launchcheck/releases/new, add a new tag, attach `Launchcheck.exe` and press "Publish release". Keep the file name, because the button looks for it.

- It leaves out files that git ignores, such as `.env.local`, because they are not uploaded with your code. The report says how many. A file that git already has is checked, even if a later rule ignores it.
- It never follows links out of the folder, and never runs git or anything else in it.
- The window can only show the app's own files. Every internet request is stopped.

## What it can read

| Check | Works on |
| --- | --- |
| Exposed keys | Text files in any language |
| Login on pages and routes | Next.js (app and pages folders, server actions, middleware), Express, Fastify, Hono, Supabase edge functions |
| Database rules | Supabase migrations, Firebase rules |
| Input checks and rate limits | The same routes as the login check |

It reads code without running it. It can miss problems and raise false alarms. It does not look at old commits, where deleted keys can still be found.

## Tests

`npm test` runs the scanner on five sample apps in `test/samples` and on the short cases in `test/styles.test.ts`. The problems in them were planted on purpose, and the tests fail if one is missed or if anything extra is reported. Add a new case whenever the scanner gets something wrong.

## How it protects people

- The GitHub App can read code and nothing else. It sees public repos, and only those private repos that you picked on GitHub. You can take them back there at any time.
- You can check only repos you can make changes to. GitHub is asked again at every check.
- Code is unpacked in memory, never saved and never run, and dropped when the check ends. Size limits stop oversized archives.
- Reports are not stored. Each one goes straight to the browser that asked for it, so nobody else can open it.
- Private code goes to the AI only if you tick the box for it. Without that, reports on private repos use the ready-written explanations.
- Found keys are cut to their first six characters before they reach a report. The report also shows a few lines of code around each problem, with passwords, keys and every value of a `.env` file hidden (`hideSecrets` in `src/scanner/secrets.ts`). Code around a found key is never sent to the AI, and other code is searched for keys first.
- The sign-in cookie is encrypted and cannot be read by scripts. Signing out also ends the GitHub access.
- Every page has a content security policy. Checks and sign-ins are rate limited.
