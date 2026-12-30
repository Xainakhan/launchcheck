const MAX_LENGTH = 140;
const REPO_NAME = /^[A-Za-z0-9-]{1,39}\/(?!\.{1,2}$)[A-Za-z0-9._-]{1,100}$/;
const GITHUB_ADDRESS = /^(?:https?:\/\/)?(?:www\.)?github\.com\//i;
const CLONE_ADDRESS = /^git@github\.com:/i;

/** "owner/name", the way GitHub writes it. */
export const isRepoName = (value: string) => value.length <= MAX_LENGTH && REPO_NAME.test(value);

/** Finds "owner/name" in what someone pasted: a link to any page of the repo, a clone address or the name itself. */
export function parseRepoName(pasted: string | null | undefined): string | null {
  const path = pasted?.trim().replace(GITHUB_ADDRESS, "").replace(CLONE_ADDRESS, "").split(/[?#]/)[0] ?? "";
  const [owner = "", name = ""] = path.split("/");
  const repo = `${owner}/${name.replace(/\.git$/i, "")}`;
  // Without a GitHub address in front, only a bare "owner/name" counts. Anything longer is another website.
  const isLink = GITHUB_ADDRESS.test(pasted?.trim() ?? "");
  const isBare = path.replace(/\/$/, "").split("/").length === 2;
  return (isLink || isBare) && isRepoName(repo) ? repo : null;
}
