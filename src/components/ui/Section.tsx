import type { ReactNode } from "react";
import { Reveal } from "@/components/motion/Reveal";
import { Container } from "./Container";
import styles from "./Section.module.css";

interface Props {
  id?: string;
  title: string;
  children: ReactNode;
}

/** One part of the home page, with its heading. */
export function Section({ id, title, children }: Props) {
  return (
    <section id={id} className={styles.section}>
      <Container>
        <Reveal className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
        </Reveal>
        {children}
      </Container>
    </section>
  );
}
