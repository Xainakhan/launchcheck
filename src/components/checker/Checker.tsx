"use client";
import { useEffect, useRef, useState } from "react";
import type { RepoSummary } from "@/lib/github-repos";
import styles from "./Checker.module.css";
import { RepoPicker } from "./RepoPicker";
import { ScanFailed } from "./ScanFailed";
import { ScanProgress } from "./ScanProgress";
import { ScanResult } from "./ScanResult";
import { Stage, useScan } from "./use-scan";

interface Props {
  repos: RepoSummary[];
  /** The repo someone asked for on the home page, before they signed in. */
  wanted?: string;
  usesAi: boolean;
  /** Where people choose which private repos we may read. Missing when the site checks public repos only. */
  shareUrl?: string;
}

export function Checker({ repos, wanted, usesAi, shareUrl }: Props) {
  const { state, start, reset } = useScan();
  const [sharePrivateCode, setSharePrivateCode] = useState(false);
  const check = (repo: string) => start(repo, sharePrivateCode);
  const top = useRef<HTMLDivElement>(null);

  // Each stage replaces the page, so move the keyboard and the view to its start.
  useEffect(() => {
    if (state.stage !== Stage.Choose) top.current?.focus();
    window.scrollTo(0, 0);
  }, [state.stage]);

  const view = () => {
    switch (state.stage) {
      case Stage.Choose:
        return (
          <RepoPicker
            repos={repos}
            wanted={wanted}
            usesAi={usesAi}
            shareUrl={shareUrl}
            sharePrivateCode={sharePrivateCode}
            onSharePrivateCode={setSharePrivateCode}
            onPick={check}
          />
        );
      case Stage.Running:
        return <ScanProgress repo={state.repo} step={state.step} onCancel={reset} />;
      case Stage.Failed:
        return <ScanFailed repo={state.repo} message={state.message} signIn={state.signIn} onRetry={() => check(state.repo)} onBack={reset} />;
      case Stage.Done:
        return <ScanResult result={state.result} onRetry={() => check(state.result.repo)} onBack={reset} />;
    }
  };

  return (
    <div ref={top} tabIndex={-1} className={styles.stage}>
      {view()}
    </div>
  );
}
