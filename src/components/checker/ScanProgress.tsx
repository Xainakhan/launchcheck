import { Button, ButtonVariant } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { Sheet } from "@/components/ui/Sheet";
import { ScanStep } from "@/lib/scan-events";
import styles from "./ScanProgress.module.css";

const STEPS: { step: ScanStep; label: string }[] = [
  { step: ScanStep.Download, label: "Getting your code from GitHub" },
  { step: ScanStep.Check, label: "Looking for keys, open doors and unchecked input" },
  { step: ScanStep.Explain, label: "Writing the explanations and fix prompts" },
];

function classFor(index: number, current: number): string | undefined {
  if (index < current) return styles.past;
  return index === current ? styles.now : undefined;
}

export function ScanProgress({ repo, step, onCancel }: { repo: string; step: ScanStep; onCancel: () => void }) {
  const current = STEPS.findIndex((s) => s.step === step);
  return (
    <>
      <Cover overlapped subject={repo} title="Checking your app" />
      <Sheet>
        <ol className={styles.steps} aria-live="polite">
          {STEPS.map(({ step, label }, i) => (
            <li key={step} className={classFor(i, current)} aria-current={i === current ? "step" : undefined}>
              {label}
            </li>
          ))}
        </ol>
        <Button variant={ButtonVariant.Quiet} onClick={onCancel}>
          Cancel
        </Button>
      </Sheet>
    </>
  );
}
