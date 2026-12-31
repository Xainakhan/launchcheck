import type { ReactNode } from "react";
import styles from "./TopBar.module.css";

/** The bar at the top. It is as wide as the screen and stays in view. */
export function TopBar({ children }: { children: ReactNode }) {
  return <div className={styles.bar}>{children}</div>;
}
