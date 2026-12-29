import { Button, ButtonLink, ButtonVariant } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { AppPath } from "@/lib/paths";
import styles from "./Checker.module.css";

interface Props {
  repo: string;
  message: string;
  /** The sign-in has ended, so trying again would not help. */
  signIn: boolean;
  onRetry: () => void;
  onBack: () => void;
}

export function ScanFailed({ repo, message, signIn, onRetry, onBack }: Props) {
  return (
    <Cover subject={repo} title="We could not finish the check" lead={message} urgent>
      <div className={styles.actions}>
        {signIn ? <ButtonLink href={AppPath.Login}>Sign in with GitHub</ButtonLink> : <Button onClick={onRetry}>Try again</Button>}
        <Button variant={ButtonVariant.Quiet} onClick={onBack}>
          Choose another repo
        </Button>
      </div>
    </Cover>
  );
}
