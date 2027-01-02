import { app, type Session, type WebContents } from "electron";
import { isAppUrl } from "./app-pages";

/** Copying a fix prompt is the only browser permission the window needs. */
const COPY = "clipboard-sanitized-write";

/** Nothing listens here, so a request sent to it goes nowhere. */
const DEAD_END = "http://127.0.0.1:1";

/**
 * Has to run before the app is ready. The browser inside Electron makes requests of its own,
 * such as for spelling lists, and those don't pass the filter of a session. This stops them too.
 */
export function cutNetwork(): void {
  app.commandLine.appendSwitch("disable-background-networking");
  app.commandLine.appendSwitch("host-resolver-rules", "MAP * ~NOTFOUND");
  app.commandLine.appendSwitch("proxy-server", DEAD_END);
}

/** Keeps the window offline: every request that is not for the app's own files is stopped. */
export function lockDownSession(session: Session): void {
  session.setSpellCheckerEnabled(false);
  session.webRequest.onBeforeRequest((details, answer) => answer({ cancel: !isAppUrl(details.url) }));
  session.setPermissionRequestHandler((_contents, permission, answer) => answer(permission === COPY));
  session.setPermissionCheckHandler((_contents, permission) => permission === COPY);
}

/** The window shows one page. It cannot go elsewhere or open other windows. */
export function lockDownContents(contents: WebContents): void {
  contents.on("will-navigate", (event) => event.preventDefault());
  contents.on("will-attach-webview", (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
}
