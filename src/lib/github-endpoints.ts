export const GITHUB_SITE = "https://github.com";
export const GITHUB_API = "https://api.github.com";
export const GITHUB_DOWNLOADS = "https://codeload.github.com";
export const GITHUB_JSON = "application/vnd.github+json";
export const USER_AGENT = "launchcheck";

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

/** One line of a file on github.com. */
export const fileUrl = (repo: string, branch: string, file: string, line: number) => `${GITHUB_SITE}/${repo}/blob/${encodePath(branch)}/${encodePath(file)}#L${line}`;

export const archiveUrl = (owner: string, name: string, branch: string) =>
  `${GITHUB_DOWNLOADS}/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/tar.gz/refs/heads/${encodePath(branch)}`;
