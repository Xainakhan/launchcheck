import type { ReactNode } from "react";
import { Container } from "./Container";
import styles from "./Sheet.module.css";

/** The main content below a Cover. */
export function Sheet({ children }: { children: ReactNode }) {
  return <Container className={styles.sheet}>{children}</Container>;
}
