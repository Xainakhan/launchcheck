import "server-only";

const read = (name: string) => process.env[name]?.trim() || undefined;

const MIN_SECRET_LENGTH = 32;

/** Sign-in needs all three. Until they are set, the site shows only the example report. */
export function authConfig() {
  const clientId = read("GITHUB_CLIENT_ID");
  const clientSecret = read("GITHUB_CLIENT_SECRET");
  const secret = read("SESSION_SECRET");
  return clientId && clientSecret && secret && secret.length >= MIN_SECRET_LENGTH ? { clientId, clientSecret, secret } : null;
}

/** The name of our GitHub App in its address. Until it is set, only public repos can be checked. */
export const githubAppSlug = () => read("GITHUB_APP_SLUG");
export const appUrl = (requestOrigin: string) => read("APP_URL")?.replace(/\/$/, "") ?? requestOrigin;
export const anthropicKey = () => read("ANTHROPIC_API_KEY");
export const redisConfig = () => {
  const url = read("UPSTASH_REDIS_REST_URL") ?? read("KV_REST_API_URL");
  const token = read("UPSTASH_REDIS_REST_TOKEN") ?? read("KV_REST_API_TOKEN");
  return url && token ? { url, token } : null;
};
