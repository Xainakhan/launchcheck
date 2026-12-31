import { Reveal } from "@/components/motion/Reveal";
import { DoorArt, KeyArt, LimitArt } from "@/components/art/CheckArt";
import { Section } from "@/components/ui/Section";
import { HomePart } from "@/lib/paths";
import styles from "./Checks.module.css";

const CHECKS = [
  { name: "Exposed keys", about: "Passwords anyone could copy", Art: KeyArt },
  { name: "Open doors", about: "Private pages without a login", Art: DoorArt },
  { name: "Input and limits", about: "Features that bots could drain", Art: LimitArt },
];

/** What we look for, shown as small moving drawings. */
export function Checks() {
  return (
    <Section id={HomePart.Checks} title="What we look for">
      <Reveal inTurn className={styles.checks}>
        {CHECKS.map(({ name, about, Art }) => (
          <article key={name} className={styles.check}>
            <div className={styles.art} aria-hidden="true">
              <Art />
            </div>
            <h3 className={styles.name}>{name}</h3>
            <p className={styles.about}>{about}</p>
          </article>
        ))}
      </Reveal>
    </Section>
  );
}
