import { CheckIcon } from "@phosphor-icons/react/dist/ssr";
import { CodeSheet } from "@/components/art/CodeSheet";
import { Button, ButtonVariant } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { ScanStep } from "@/lib/scan-events";
import styles from "./ScanProgress.module.css";

export interface StepLabel {
  step: ScanStep;
  label: string;
}

const SITE_STEPS: StepLabel[] = [
  { step: ScanStep.Download, label: "Getting your code from GitHub" },
  { step: ScanStep.Check, label: "Looking for keys, open doors and unchecked input" },
  { step: ScanStep.Explain, label: "Writing the explanations and fix prompts" },
];

function classFor(index: number, current: number): string | undefined {
  if (index < current) return styles.past;
  return index === current ? styles.now : undefined;
}

/** Moves for as long as the check runs. */
const Scanning = () => (
  <div className={styles.art} aria-hidden="true">
    <CodeSheet busy />
  </div>
);

interface Props {
  repo: string;
  step: ScanStep;
  /** The desktop app works in fewer steps than the site. */
  steps?: StepLabel[];
  onCancel: () => void;
}

export function ScanProgress({ repo, step, steps = SITE_STEPS, onCancel }: Props) {
  const current = steps.findIndex((s) => s.step === step);
  return (
    <Cover subject={repo} title="Checking your app" aside={<Scanning />}>
      <ol className={styles.steps} aria-live="polite">
        {steps.map(({ step, label }, i) => (
          <li key={step} className={classFor(i, current)} aria-current={i === current ? "step" : undefined}>
            <span className={styles.sign}>{i < current && <CheckIcon size={16} weight="bold" />}</span>
            {label}
          </li>
        ))}
      </ol>
      <Button variant={ButtonVariant.Quiet} onClick={onCancel}>
        Cancel
      </Button>
    </Cover>
  );
}
