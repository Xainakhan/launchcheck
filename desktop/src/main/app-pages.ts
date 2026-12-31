import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { protocol, type Session } from "electron";

const SCHEME = "app";
export const APP_ORIGIN = `${SCHEME}://launchcheck`;
export const HOME_URL = `${APP_ORIGIN}/index.html`;

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const POLICY = ["default-src 'none'", "script-src 'self'", "style-src 'self'", "font-src 'self'", "img-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'"].join("; ");

export const isAppUrl = (url: string) => url.startsWith(`${APP_ORIGIN}/`);

/** Has to run before the app is ready. */
export const registerScheme = () => protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true } }]);

/** Serves the window's own files. They are listed once at the start, so no address can reach another file. */
export function servePages(session: Session, folder: string): void {
  const pages = new Map(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .map((file) => [file.slice(folder.length).replaceAll("\\", "/"), file]),
  );
  session.protocol.handle(SCHEME, (request) => {
    const file = isAppUrl(request.url) ? pages.get(new URL(request.url).pathname) : undefined;
    if (!file) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(readFileSync(file)), {
      headers: { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Content-Security-Policy": POLICY, "X-Content-Type-Options": "nosniff" },
    });
  });
}
