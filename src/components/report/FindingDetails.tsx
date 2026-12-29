import type { Finding } from "@/scanner/types";
import styles from "./FindingDetails.module.css";
import { FixPrompt } from "./FixPrompt";
import { PlaceList } from "./PlaceList";
import type { Source } from "./source";

export function FindingDetails({ finding, source }: { finding: Finding; source?: Source }) {
  return (
    <div className={styles.details}>
      <p className={styles.what}>{finding.what}</p>
      <section className={styles.steps}>
        <h4 className={styles.heading}>How to fix it</h4>
        <ol>
          {finding.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <FixPrompt className={styles.prompt} text={finding.prompt} />
      <section className={styles.places}>
        <h4 className={styles.heading}>Where we found it</h4>
        <PlaceList places={finding.places} source={source} />
      </section>
    </div>
  );
}
