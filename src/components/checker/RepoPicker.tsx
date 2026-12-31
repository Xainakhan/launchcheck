import { ArrowRightIcon, MagnifyingGlassIcon } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink, ButtonVariant } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Sheet } from "@/components/ui/Sheet";
import { Tone } from "@/components/ui/tone";
import type { RepoSummary } from "@/lib/github-repos";
import styles from "./RepoPicker.module.css";
import { timeAgo } from "./time-ago";

/** Shorter lists are quicker to read than to search. */
const SEARCH_FROM = 7;

function RepoCard({ repo: { fullName, isPrivate, language, pushedAt }, onPick }: { repo: RepoSummary; onPick: (repo: string) => void }) {
  const [owner, name] = fullName.split("/");
  return (
    <li>
      <button type="button" className={styles.repo} aria-label={`Check ${fullName}`} onClick={() => onPick(fullName)}>
        <span className={styles.owner}>
          {owner}/ {isPrivate && <Badge tone={Tone.Plain}>Private</Badge>}
        </span>
        <span className={styles.name}>{name}</span>
        <span className={styles.about}>{[language, pushedAt && `changed ${timeAgo(pushedAt)}`].filter(Boolean).join(", ")}</span>
        <span className={styles.go}>
          Check <ArrowRightIcon size={20} data-arrow />
        </span>
      </button>
    </li>
  );
}

interface Intro {
  title: string;
  lead: string;
  /** The repo that is ready to check. */
  found?: RepoSummary;
}

/** Goes straight to the repo someone asked for, or says why it is missing. */
function introFor(repos: RepoSummary[], canShare: boolean, wanted?: string): Intro {
  const found = wanted && repos.find((r) => r.fullName.toLowerCase() === wanted.toLowerCase());
  if (found) return { title: `Ready to check ${found.fullName}`, lead: "Press the button to start, or pick another app from the list.", found };
  if (wanted) {
    const reason = canShare ? "If it is private, choose it on GitHub first." : "This site can check public repos only, so make sure it is not private.";
    return { title: `We can't see ${wanted}`, lead: `${reason} If it belongs to someone else, they need to let you make changes to it.` };
  }
  const listed = canShare ? "These are your public repos and the private ones you chose to share" : "These are your public repos";
  return { title: "Which app should we check?", lead: `${listed}, with the newest changes first.` };
}

interface Props {
  repos: RepoSummary[];
  wanted?: string;
  usesAi: boolean;
  shareUrl?: string;
  sharePrivateCode: boolean;
  onSharePrivateCode: (share: boolean) => void;
  onPick: (repo: string) => void;
}

export function RepoPicker({ repos, wanted, usesAi, shareUrl, sharePrivateCode, onSharePrivateCode, onPick }: Props) {
  const [filter, setFilter] = useState("");
  const query = filter.trim().toLowerCase();
  const shown = repos.filter((r) => r.fullName.toLowerCase().includes(query));
  const asksToShare = usesAi && repos.some((r) => r.isPrivate);
  const { title, lead, found } = introFor(repos, !!shareUrl, wanted);
  return (
    <>
      <Cover title={title} lead={lead}>
        {(found || shareUrl) && (
          <div className={styles.actions}>
            {found && (
              <Button onClick={() => onPick(found.fullName)}>
                Start the check
                <ArrowRightIcon size={20} data-arrow />
              </Button>
            )}
            {shareUrl && (
              <ButtonLink href={shareUrl} variant={ButtonVariant.Quiet}>
                Choose private repos on GitHub
              </ButtonLink>
            )}
          </div>
        )}
        {repos.length >= SEARCH_FROM && (
          <label className={styles.search}>
            <MagnifyingGlassIcon size={20} />
            <input type="search" aria-label="Find a repo" placeholder="Find a repo" value={filter} onChange={(e) => setFilter(e.target.value)} autoComplete="off" spellCheck={false} />
          </label>
        )}
      </Cover>
      <Sheet>
        {repos.length === 0 && <p className={styles.empty}>{shareUrl ? "There is nothing to check yet. Use the button above to share a private repo." : "You have no public repos yet."}</p>}
        {repos.length > 0 && shown.length === 0 && <p className={styles.empty}>No repo matches &ldquo;{filter}&rdquo;.</p>}
        <ul className={styles.repos}>
          {shown.map((repo) => (
            <RepoCard key={repo.fullName} repo={repo} onPick={onPick} />
          ))}
        </ul>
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
