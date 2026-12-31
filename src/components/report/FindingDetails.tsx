import type { Finding } from "@/scanner/types";
import { FileList } from "./FileList";
import styles from "./FindingDetails.module.css";
import { FixPrompt } from "./FixPrompt";
import type { Source } from "./source";

export function FindingDetails({ finding, source }: { finding: Finding; source?: Source }) {
  return (
    <div className={styles.details}>
      <p className={styles.what}>{finding.what}</p>
      <section className={styles.where}>
        <h4 className={styles.heading}>Where it is</h4>
        <FileList places={finding.places} source={source} />
      </section>
      <section className={styles.steps}>
        <h4 className={styles.heading}>How to fix it</h4>
        <ol>
          {finding.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <FixPrompt text={finding.prompt} />
    </div>
  );
}
