import type { ReactNode } from "react";
import styles from "./Badge.module.css";
import type { Tone } from "./tone";

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {children}
    </span>
  );
}
