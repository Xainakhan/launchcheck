import { CheckTiles } from "@/components/report/CheckTiles";
import { headline, SEVERITY_LOOK } from "@/components/report/report-copy";
import { Badge } from "@/components/ui/Badge";
import { EXAMPLE_NAME, exampleReport } from "@/samples/example-report";
import styles from "./ReportPreview.module.css";

const SHOWN_FINDINGS = 4;

/** The top of the example report, so people see what they will get. */
export function ReportPreview() {
  const { title } = headline(exampleReport);
  return (
    <figure className={styles.preview}>
      <figcaption className={styles.caption}>
        <span>{EXAMPLE_NAME}</span>
        <strong>{title}</strong>
      </figcaption>
      <CheckTiles report={exampleReport} compact />
      <ul className={styles.findings}>
        {exampleReport.findings.slice(0, SHOWN_FINDINGS).map(({ id, title, severity }) => (
          <li key={id}>
            <span>{title}</span>
            <Badge tone={SEVERITY_LOOK[severity].tone}>{SEVERITY_LOOK[severity].label}</Badge>
          </li>
        ))}
      </ul>
    </figure>
  );
}
