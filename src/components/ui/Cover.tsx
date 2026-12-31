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
  /** The first page people see gets a larger title. */
  large?: boolean;
  before?: ReactNode;
  /** A picture next to the text on wide screens. */
  aside?: ReactNode;
  children?: ReactNode;
}

/** The title and first words of every page. Its parts arrive one after another. */
export function Cover({ title, lead, subject, urgent = false, large = false, before, aside, children }: Props) {
  return (
    <Container>
      <header className={cx(styles.cover, large && styles.large, !!aside && styles.split)}>
        <div className={styles.words}>
          {before}
          {subject && <p className={styles.subject}>{subject}</p>}
          <h1 className={styles.title}>{title}</h1>
          {lead && (
            <p className={styles.lead} role={urgent ? "alert" : undefined}>
              {lead}
            </p>
          )}
          {children}
        </div>
        {aside && <div className={styles.aside}>{aside}</div>}
      </header>
    </Container>
  );
}
