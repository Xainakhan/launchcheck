import { CopyButton } from "./CopyButton";
import styles from "./FixPrompt.module.css";

export function FixPrompt({ text }: { text: string }) {
  return (
    <section className={styles.prompt}>
      <div className={styles.head}>
        <h4 className={styles.heading}>Fix prompt for your AI coding tool</h4>
        <CopyButton text={text} label="Copy prompt" />
      </div>
      <pre className={styles.text} tabIndex={0}>
        {text}
      </pre>
    </section>
  );
}
