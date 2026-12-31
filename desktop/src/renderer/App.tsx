import { useEffect, useRef } from "react";
import styles from "@/components/checker/Checker.module.css";
import { ScanProgress, type StepLabel } from "@/components/checker/ScanProgress";
import { BrandMark } from "@/components/layout/BrandMark";
import header from "@/components/layout/SiteHeader.module.css";
import { ReportView } from "@/components/report/ReportView";
import { Button, ButtonVariant } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { ScanStep } from "@/lib/scan-events";
import type { LeftOut } from "../shared/desktop-api";
import { Stage, useFolderScan } from "./use-folder-scan";

const STEPS: StepLabel[] = [
  { step: ScanStep.Download, label: "Reading your folder" },
  { step: ScanStep.Check, label: "Looking for keys, open doors and unchecked input" },
];

const files = (n: number) => (n === 1 ? "1 file" : `${n} files`);

function describeLeftOut({ ignored, ignoredSettings, unreadable }: LeftOut): string {
  const notes: string[] = [];
  if (ignored) {
    const names = ignoredSettings.length ? `, including ${ignoredSettings.join(", ")}` : "";
    notes.push(`We left out ${files(ignored)} that git ignores${names}. They are not uploaded with your code, so keep them on this computer.`);
  }
  if (unreadable) notes.push(`We could not open ${files(unreadable)} or folders.`);
  return notes.join(" ");
}

function Start({ onChoose }: { onChoose: () => void }) {
  return (
    <Cover title="Is your AI-built app ready to go online?" lead="Choose the folder that holds your app. We look for the security mistakes that AI tools often leave behind, and tell you how to fix each one.">
      <div className={styles.actions}>
        <Button onClick={onChoose}>Choose a folder</Button>
      </div>
      <FinePrint>Everything happens on this computer. Your code is read, never changed or sent anywhere, and this works without the internet.</FinePrint>
    </Cover>
  );
}

export function App() {
  const { state, choose, check, cancel } = useFolderScan();
  const top = useRef<HTMLElement>(null);

  // Each stage replaces the page, so move the keyboard and the view to its start.
  useEffect(() => {
    if (state.stage !== Stage.Choose) top.current?.focus();
    window.scrollTo(0, 0);
  }, [state.stage]);

  const view = () => {
    switch (state.stage) {
      case Stage.Choose:
        return <Start onChoose={choose} />;
      case Stage.Running:
        return <ScanProgress repo={state.name} step={state.step} steps={STEPS} onCancel={cancel} />;
      case Stage.Failed:
        return (
          <Cover subject={state.name} title="We could not finish the check" lead={state.message} urgent>
            <div className={styles.actions}>
              <Button onClick={choose}>Choose another folder</Button>
              <Button variant={ButtonVariant.Quiet} onClick={() => check(state.name)}>
                Try again
              </Button>
            </div>
          </Cover>
        );
      case Stage.Done: {
        const toolbar = (
          <div className={styles.toolbar}>
            <Button variant={ButtonVariant.Quiet} onClick={choose}>
              Choose another folder
            </Button>
            <Button variant={ButtonVariant.Quiet} onClick={() => check(state.name)}>
              Check again
            </Button>
          </div>
        );
        return <ReportView report={state.report} name={state.name} toolbar={toolbar} leftOut={describeLeftOut(state.leftOut)} />;
      }
    }
  };

  return (
    <>
      <div className={header.header}>
        <Container className={header.bar}>
          <span className={header.brand}>
            <BrandMark />
            Launchcheck
          </span>
        </Container>
      </div>
      <main ref={top} tabIndex={-1} className={styles.stage}>
        {view()}
      </main>
    </>
  );
}
