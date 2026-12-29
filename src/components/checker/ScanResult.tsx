import { ReportView } from "@/components/report/ReportView";
import { Button, ButtonVariant } from "@/components/ui/Button";
import styles from "./Checker.module.css";
import type { ScanState, Stage } from "./use-scan";

interface Props {
  result: Extract<ScanState, { stage: Stage.Done }>["result"];
  onRetry: () => void;
  onBack: () => void;
}

export function ScanResult({ result: { report, repo, branch }, onRetry, onBack }: Props) {
  const toolbar = (
    <div className={styles.toolbar}>
      <Button variant={ButtonVariant.Quiet} onClick={onBack}>
        Choose another repo
      </Button>
      <Button variant={ButtonVariant.Quiet} onClick={onRetry}>
        Check again
      </Button>
    </div>
  );
  return <ReportView report={report} name={repo} source={{ repo, branch }} toolbar={toolbar} />;
}
