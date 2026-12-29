import type { ReactNode } from "react";
import styles from "./Container.module.css";
import { cx } from "./cx";

/** Keeps content at the page width. */
export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx(styles.container, className)}>{children}</div>;
}
