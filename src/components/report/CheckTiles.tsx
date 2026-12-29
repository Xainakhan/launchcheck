import { cx } from "@/components/ui/cx";
import { Tone } from "@/components/ui/tone";
import { CheckStatus, Severity, type CheckResult, type Report } from "@/scanner/types";
import styles from "./CheckTiles.module.css";
import { CHECK_NAMES, STATUS_LOOK } from "./report-copy";

/** Shown instead of a count when there was nothing to read. */
const NO_COUNT = "?";

function Tile({ check, report, compact }: { check: CheckResult; report: Report; compact: boolean }) {
  const findings = report.findings.filter((f) => f.check === check.id);
  const places = findings.reduce((n, f) => n + f.places.length, 0);
  const minor = findings.length > 0 && findings.every((f) => f.severity === Severity.Medium);
  const { label, tone } = STATUS_LOOK[check.status];
  return (
    <li className={styles.tile} data-tone={minor ? Tone.Amber : tone}>
      <div className={styles.score}>
        <strong className={styles.name}>{CHECK_NAMES[check.id]}</strong>
        <span className={styles.count} aria-hidden="true">
          {check.status === CheckStatus.Unknown ? NO_COUNT : places}
        </span>
        <span className={styles.status}>{label}</span>
      </div>
      {!compact && <p className={styles.note}>{check.note}</p>}
    </li>
  );
}

/** One coloured tile for each check, with the number of places to look at. */
export function CheckTiles({ report, compact = false }: { report: Report; compact?: boolean }) {
  return (
    <ul className={cx(styles.tiles, compact && styles.compact)}>
      {report.checks.map((check) => (
        <Tile key={check.id} check={check} report={report} compact={compact} />
      ))}
    </ul>
  );
}
