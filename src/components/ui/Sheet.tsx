import type { ReactNode } from "react";
import { Container } from "./Container";
import styles from "./Sheet.module.css";

/** Content that starts on top of the cover's lower edge. Use with an overlapped Cover. */
export function Sheet({ children }: { children: ReactNode }) {
  return <Container className={styles.sheet}>{children}</Container>;
}
