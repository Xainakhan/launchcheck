/** Every address on this site that code links to or calls. */
export enum AppPath {
  Home = "/",
  Login = "/api/auth/login",
  Callback = "/api/auth/callback",
  Logout = "/api/auth/logout",
  Scan = "/api/scan",
}

/** The newest desktop app. It is a file on the repo's GitHub releases page, so the name there has to stay Launchcheck.exe. */
export const DESKTOP_DOWNLOAD = "https://github.com/Xainakhan/launchcheck/releases/latest/download/Launchcheck.exe";

/** Names of the values these addresses can carry. */
export enum AppParam {
  Repo = "repo",
  Problem = "problem",
}

/** Adds the repo someone asked for, so it is still known on the next page. */
export const withRepo = (path: AppPath, repo: string) => `${path}?${new URLSearchParams({ [AppParam.Repo]: repo })}`;

/** Parts of the home page that links can jump to. */
export enum HomePart {
  Start = "start",
  Checks = "checks",
  How = "how",
  Desktop = "desktop",
}

export const toPart = (part: HomePart) => `${AppPath.Home}#${part}`;
