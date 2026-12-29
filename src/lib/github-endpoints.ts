export const GITHUB_SITE = "https://github.com";
export const GITHUB_API = "https://api.github.com";
export const GITHUB_DOWNLOADS = "https://codeload.github.com";
export const GITHUB_JSON = "application/vnd.github+json";
export const USER_AGENT = "launchcheck";

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** One line of a file on github.com. */
export const fileUrl = (repo: string, branch: string, file: string, line: number) => `${GITHUB_SITE}/${repo}/blob/${encodePath(branch)}/${encodePath(file)}#L${line}`;

/** The API path that hands out a download link for one branch. */
export const archivePath = (owner: string, name: string, branch: string) =>
  `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/tarball/refs/heads/${encodePath(branch)}`;

/** GitHub's own page for choosing which repos our app may read. */
export const chooseReposUrl = (appSlug: string) => `${GITHUB_SITE}/apps/${encodeURIComponent(appSlug)}/installations/new`;
