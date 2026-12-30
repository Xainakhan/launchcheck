import type { ReactNode } from "react";
import { Container } from "./Container";
import styles from "./Cover.module.css";

interface Props {
  title: string;
  lead?: ReactNode;
  /** A short line above the title, such as the name of the repo. */
  subject?: string;
  /** Read out as soon as it appears. For errors. */
  urgent?: boolean;
  before?: ReactNode;
  children?: ReactNode;
}

/** The title and first words of every page, like the cover of a printed report. */
export function Cover({ title, lead, subject, urgent = false, before, children }: Props) {
  return (
    <header className={styles.cover}>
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
