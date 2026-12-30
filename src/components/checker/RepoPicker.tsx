import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink, ButtonVariant } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Sheet } from "@/components/ui/Sheet";
import { Tone } from "@/components/ui/tone";
import type { RepoSummary } from "@/lib/github-repos";
import styles from "./RepoPicker.module.css";
import { timeAgo } from "./time-ago";

/** Shorter lists are quicker to read than to search. */
const SEARCH_FROM = 7;

function RepoRow({ repo: { fullName, isPrivate, language, pushedAt }, onPick }: { repo: RepoSummary; onPick: (repo: string) => void }) {
  return (
    <li>
      <button type="button" className={styles.repo} onClick={() => onPick(fullName)}>
        <span className={styles.name}>
          {fullName} {isPrivate && <Badge tone={Tone.Plain}>Private</Badge>}
        </span>
        <span className={styles.about}>{[language, pushedAt && `changed ${timeAgo(pushedAt)}`].filter(Boolean).join(", ")}</span>
        <span className={styles.go}>Check</span>
      </button>
    </li>
  );
}

interface Props {
  repos: RepoSummary[];
  usesAi: boolean;
  shareUrl?: string;
  sharePrivateCode: boolean;
  onSharePrivateCode: (share: boolean) => void;
  onPick: (repo: string) => void;
}

export function RepoPicker({ repos, usesAi, shareUrl, sharePrivateCode, onSharePrivateCode, onPick }: Props) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const shown = repos.filter((r) => r.fullName.toLowerCase().includes(query));
  const asksToShare = usesAi && repos.some((r) => r.isPrivate);
  const lead = shareUrl
    ? "These are your public repos and the private ones you chose to share, with the newest changes first."
    : "These are your public repos, with the newest changes first.";
  return (
    <>
      <Cover overlapped title="Which app should we check?" lead={lead}>
        {shareUrl && (
          <div className={styles.share}>
            <ButtonLink href={shareUrl} variant={ButtonVariant.Quiet}>
              Choose private repos on GitHub
            </ButtonLink>
          </div>
        )}
        {repos.length >= SEARCH_FROM && (
          <label className={styles.search}>
            Find a repo
            <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        )}
      </Cover>
      <Sheet>
        <div className={styles.repos}>
          {repos.length === 0 && <p className={styles.empty}>{shareUrl ? "There is nothing to check yet. Use the button above to share a private repo." : "You have no public repos yet."}</p>}
          {repos.length > 0 && shown.length === 0 && <p className={styles.empty}>No repo matches &ldquo;{filter}&rdquo;.</p>}
          <ul>
            {shown.map((repo) => (
              <RepoRow key={repo.fullName} repo={repo} onPick={onPick} />
            ))}
          </ul>
        </div>
        {asksToShare && (
          <label className={styles.consent}>
            <input type="checkbox" checked={sharePrivateCode} onChange={(e) => onSharePrivateCode(e.target.checked)} />
            <span>
              For private repos, send short pieces of code to Claude, an AI model by Anthropic, for explanations that fit your app. Anthropic normally deletes them within 30 days. If this is off, you get our ready-written ones.
            </span>
          </label>
        )}
        <FinePrint>
          We read the code once and don&rsquo;t keep it.
          {usesAi && " For public repos, short pieces of code around each problem go to Claude, an AI model by Anthropic, to write the explanations. Keys are taken out first."}
        </FinePrint>
      </Sheet>
    </>
  );
}
