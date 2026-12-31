/** Every address on this site that code links to or calls. */
export enum AppPath {
  Home = "/",
  Login = "/api/auth/login",
  Callback = "/api/auth/callback",
  Logout = "/api/auth/logout",
  Scan = "/api/scan",
}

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
}

export const toPart = (part: HomePart) => `${AppPath.Home}#${part}`;
