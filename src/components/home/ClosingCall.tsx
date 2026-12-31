import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink, ButtonVariant } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { HomePart, toPart } from "@/lib/paths";
import styles from "./ClosingCall.module.css";

/** Sends people who read to the end back to the first step. */
export function ClosingCall() {
  return (
    <Container>
      <Reveal className={styles.call}>
        <h2 className={styles.title}>Check your app before you share its link</h2>
        <ButtonLink href={toPart(HomePart.Start)} variant={ButtonVariant.Inverse}>
          Check my app
          <ArrowRightIcon size={20} data-arrow />
        </ButtonLink>
      </Reveal>
    </Container>
  );
}
