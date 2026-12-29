import type { ReactNode } from "react";
import styles from "./Notice.module.css";

/** A message that needs attention. */
export function Notice({ children, urgent = false }: { children: ReactNode; urgent?: boolean }) {
  return (
    <p className={styles.notice} role={urgent ? "alert" : undefined}>
      {children}
    </p>
  );
}
