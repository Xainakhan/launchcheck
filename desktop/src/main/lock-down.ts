import type { Session, WebContents } from "electron";
import { isAppUrl } from "./app-pages";

/** Copying a fix prompt is the only browser permission the window needs. */
const COPY = "clipboard-sanitized-write";

/** Keeps the window offline: every request that is not for the app's own files is stopped. */
export function lockDownSession(session: Session): void {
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
