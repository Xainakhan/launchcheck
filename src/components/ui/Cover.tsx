import type { ReactNode } from "react";
import { Container } from "./Container";
import styles from "./Cover.module.css";
import { cx } from "./cx";

interface Props {
  title: string;
  lead?: ReactNode;
  /** A short line above the title, such as the name of the repo. */
  subject?: string;
  /** Read out as soon as it appears. For errors. */
  urgent?: boolean;
  /** Leaves room below for a sheet that overlaps the cover. */
  overlapped?: boolean;
  before?: ReactNode;
  children?: ReactNode;
}

/** The dark band at the top of every page, like the cover of a printed report. */
export function Cover({ title, lead, subject, urgent = false, overlapped = false, before, children }: Props) {
  return (
    <header className={cx(styles.cover, overlapped && styles.overlapped)}>
      <Container>
        {before}
        {subject && <p className={styles.subject}>{subject}</p>}
        <h1 className={styles.title}>{title}</h1>
        {lead && (
          <p className={styles.lead} role={urgent ? "alert" : undefined}>
            {lead}
          </p>
        )}
        {children}
      </Container>
    </header>
  );
}
