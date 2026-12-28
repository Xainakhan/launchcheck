const IGNORED_DIRS =
  /(^|\/)(node_modules|\.git|\.next|dist|build|out|coverage|vendor|\.venv|venv|__pycache__|\.turbo|\.vercel)\//;
const TEXT_FILE =
  /\.(jsx?|tsx?|mjs|cjs|mts|cts|vue|svelte|astro|html?|json|ya?ml|toml|ini|conf|cfg|properties|sql|rules|py|rb|php|go|rs|java|kt|swift|dart|cs|sh|bash|ps1|bat|md|mdx|txt|pem|key|tf|tfvars|gradle|plist|xml|ipynb)$/i;
const TEXT_NAME = /(^|\/)(\.env[^/]*|\.npmrc|Dockerfile[^/]*|Procfile|id_rsa|id_ed25519)$/;
const LOCKFILE = /(^|\/)(package-lock\.json|pnpm-lock\.yaml|npm-shrinkwrap\.json|composer\.lock)$/;

export const MAX_FILE_BYTES = 1_000_000;

export function shouldRead(path: string): boolean {
  if (IGNORED_DIRS.test(path) || LOCKFILE.test(path) || /\.min\.js$/.test(path)) return false;
  return TEXT_FILE.test(path) || TEXT_NAME.test(path);
}

export const isTestPath = (path: string) =>
  /(^|\/)(tests?|__tests__|__mocks__|e2e|cypress|fixtures|spec)\//i.test(path) ||
  /\.(test|spec|stories)\.[a-z]+$/i.test(path);

export const isScript = (path: string) => /\.(jsx?|tsx?|mjs|cjs|mts|cts)$/i.test(path) && !/\.d\.ts$/.test(path);

export const isExampleEnv = (path: string) => /example|sample|template|dist|defaults?$/i.test(path);

export function lineAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++;
  return line;
}
