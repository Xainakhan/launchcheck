import { cx } from "@/components/ui/cx";
import { CopyButton } from "./CopyButton";
import styles from "./FixPrompt.module.css";

export function FixPrompt({ text, className }: { text: string; className?: string }) {
  return (
    <section className={cx(styles.prompt, className)}>
      <div className={styles.head}>
        <h4 className={styles.heading}>Fix prompt for your AI coding tool</h4>
        <CopyButton text={text} />
      </div>
      <pre className={styles.text} tabIndex={0}>
        {text}
      </pre>
    </section>
  );
}
