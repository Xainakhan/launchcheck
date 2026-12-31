import type { Icon } from "@phosphor-icons/react";
import { CopyIcon, GithubLogoIcon, LinkSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "@/components/motion/Reveal";
import { Section } from "@/components/ui/Section";
import { HomePart } from "@/lib/paths";
import styles from "./Steps.module.css";

const STEPS: { name: string; Icon: Icon }[] = [
  { name: "Paste your link", Icon: LinkSimpleIcon },
  { name: "Sign in with GitHub", Icon: GithubLogoIcon },
  { name: "Copy the fixes", Icon: CopyIcon },
];

export function Steps() {
  return (
    <Section id={HomePart.How} title="How it works">
      <Reveal inTurn className={styles.steps}>
        {STEPS.map(({ name, Icon }, i) => (
          <div key={name} className={styles.step}>
            <span className={styles.icon}>
              <Icon size={32} />
            </span>
            <h3 className={styles.name}>
              <span className={styles.number}>{i + 1}</span> {name}
            </h3>
          </div>
        ))}
      </Reveal>
    </Section>
  );
}
