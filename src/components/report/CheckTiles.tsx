import { CountUp } from "@/components/motion/CountUp";
import { Tone } from "@/components/ui/tone";
import { CheckStatus, Severity, type CheckResult, type Report } from "@/scanner/types";
import styles from "./CheckTiles.module.css";
import { CHECK_NAMES, STATUS_LOOK } from "./report-copy";

/** Shown instead of a count when there was nothing to read. */
const NO_COUNT = "?";

function Tile({ check, report }: { check: CheckResult; report: Report }) {
  const findings = report.findings.filter((f) => f.check === check.id);
  const places = findings.reduce((n, f) => n + f.places.length, 0);
  const minor = findings.length > 0 && findings.every((f) => f.severity === Severity.Medium);
  const { label, tone } = STATUS_LOOK[check.status];
  return (
    <li className={styles.tile} data-tone={minor ? Tone.Outlined : tone}>
      <div className={styles.score}>
        <strong className={styles.name}>{CHECK_NAMES[check.id]}</strong>
        <span className={styles.count} aria-hidden="true">
          {check.status === CheckStatus.Unknown ? NO_COUNT : <CountUp to={places} />}
        </span>
        <span className={styles.status}>{label}</span>
      </div>
      <p className={styles.note}>{check.note}</p>
    </li>
  );
}

/** One tile for each check, with the number of places to look at. */
export function CheckTiles({ report }: { report: Report }) {
  return (
    <ul className={styles.tiles}>
      {report.checks.map((check) => (
        <Tile key={check.id} check={check} report={report} />
      ))}
    </ul>
  );
}
