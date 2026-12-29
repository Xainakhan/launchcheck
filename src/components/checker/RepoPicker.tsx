import { useState } from "react";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Sheet } from "@/components/ui/Sheet";
import type { RepoSummary } from "@/lib/github";
import styles from "./RepoPicker.module.css";
import { timeAgo } from "./time-ago";

/** Shorter lists are quicker to read than to search. */
const SEARCH_FROM = 7;

function RepoRow({ repo: { fullName, language, pushedAt }, onPick }: { repo: RepoSummary; onPick: (repo: string) => void }) {
  return (
    <li>
      <button type="button" className={styles.repo} onClick={() => onPick(fullName)}>
        <span className={styles.name}>{fullName}</span>
        <span className={styles.about}>{[language, pushedAt && `changed ${timeAgo(pushedAt)}`].filter(Boolean).join(", ")}</span>
        <span className={styles.go}>Check</span>
      </button>
    </li>
  );
}

export function RepoPicker({ repos, usesAi, onPick }: { repos: RepoSummary[]; usesAi: boolean; onPick: (repo: string) => void }) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const shown = repos.filter((r) => r.fullName.toLowerCase().includes(query));
  return (
    <>
      <Cover overlapped title="Which app should we check?" lead="These are your public repos, with the newest changes first.">
        {repos.length >= SEARCH_FROM && (
          <label className={styles.search}>
            Find a repo
            <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        )}
      </Cover>
      <Sheet>
        <div className={styles.repos}>
          {repos.length === 0 && <p className={styles.empty}>You have no public repos yet. This version can&rsquo;t check private ones.</p>}
          {repos.length > 0 && shown.length === 0 && <p className={styles.empty}>No repo matches &ldquo;{filter}&rdquo;.</p>}
          <ul>
            {shown.map((repo) => (
              <RepoRow key={repo.fullName} repo={repo} onPick={onPick} />
            ))}
          </ul>
        </div>
        <FinePrint>
          We read the code once and don&rsquo;t keep it.
          {usesAi && " Short pieces of code around each problem go to Claude, an AI model by Anthropic, to write the explanations. Keys are taken out first."}
        </FinePrint>
      </Sheet>
    </>
  );
}
