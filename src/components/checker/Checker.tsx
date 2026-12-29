"use client";
import { useEffect, useRef } from "react";
import type { RepoSummary } from "@/lib/github";
import styles from "./Checker.module.css";
import { RepoPicker } from "./RepoPicker";
import { ScanFailed } from "./ScanFailed";
import { ScanProgress } from "./ScanProgress";
import { ScanResult } from "./ScanResult";
import { Stage, useScan } from "./use-scan";

export function Checker({ repos, usesAi }: { repos: RepoSummary[]; usesAi: boolean }) {
  const { state, start, reset } = useScan();
  const top = useRef<HTMLDivElement>(null);

  // Each stage replaces the page, so move the keyboard and the view to its start.
  useEffect(() => {
    if (state.stage !== Stage.Choose) top.current?.focus();
    window.scrollTo(0, 0);
  }, [state.stage]);

  const view = () => {
    switch (state.stage) {
      case Stage.Choose:
        return <RepoPicker repos={repos} usesAi={usesAi} onPick={start} />;
      case Stage.Running:
        return <ScanProgress repo={state.repo} step={state.step} onCancel={reset} />;
      case Stage.Failed:
        return <ScanFailed repo={state.repo} message={state.message} signIn={state.signIn} onRetry={() => start(state.repo)} onBack={reset} />;
      case Stage.Done:
        return <ScanResult result={state.result} onRetry={() => start(state.result.repo)} onBack={reset} />;
    }
  };

  return (
    <div ref={top} tabIndex={-1} className={styles.stage}>
      {view()}
    </div>
  );
}
