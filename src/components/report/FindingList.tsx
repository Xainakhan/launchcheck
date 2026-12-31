import { CaretDownIcon } from "@phosphor-icons/react/dist/ssr";
import { Badge } from "@/components/ui/Badge";
import type { Finding } from "@/scanner/types";
import { FindingDetails } from "./FindingDetails";
import styles from "./FindingList.module.css";
import { CHECK_NAMES, SEVERITY_LOOK } from "./report-copy";
import type { Source } from "./source";

/** The first file, and how many places there are besides. */
function whereIs({ places: [first, ...rest] }: Finding): string {
  if (!first) return "";
  return `${first.file}:${first.line}${rest.length ? ` and ${rest.length} more` : ""}`;
}

function FindingRow({ finding, source, open }: { finding: Finding; source?: Source; open: boolean }) {
  const { label, tone } = SEVERITY_LOOK[finding.severity];
  return (
    <details className={styles.row} open={open}>
      <summary className={styles.summary}>
        <span className={styles.priority}>
          <Badge tone={tone}>{label}</Badge>
        </span>
        <div className={styles.name}>
          <h3 className={styles.title}>{finding.title}</h3>
          <p className={styles.where}>{whereIs(finding)}</p>
        </div>
        <span className={styles.check}>{CHECK_NAMES[finding.check]}</span>
        <CaretDownIcon className={styles.sign} size={20} />
      </summary>
      <FindingDetails finding={finding} source={source} />
    </details>
  );
}

/** Every problem as one row of a priority list. A row opens to show how to fix it. */
export function FindingList({ findings, source }: { findings: Finding[]; source?: Source }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>What to fix, in order</h2>
      <div className={styles.list}>
        {findings.map((finding, i) => (
          <FindingRow key={finding.id} finding={finding} source={source} open={i === 0} />
        ))}
      </div>
    </section>
  );
}
