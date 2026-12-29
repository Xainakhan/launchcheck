import type { ReactNode } from "react";
import styles from "./FinePrint.module.css";

export function FinePrint({ children }: { children: ReactNode }) {
  return <p className={styles.fine}>{children}</p>;
}
