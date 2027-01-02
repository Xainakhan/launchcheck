import { ScanArt } from "@/components/art/ScanArt";
import { Container } from "@/components/ui/Container";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Notice } from "@/components/ui/Notice";
import { AppPath } from "@/lib/paths";
import { Checks } from "./Checks";
import { ClosingCall } from "./ClosingCall";
import { DesktopApp } from "./DesktopApp";
import styles from "./Landing.module.css";
import { LinkHelp } from "./LinkHelp";
import { RepoForm } from "./RepoForm";
import { Steps } from "./Steps";

interface Props {
  /** The repo someone already asked for. */
  wanted?: string;
  message?: string;
  canSignIn: boolean;
  readsPrivate: boolean;
}

export function Landing({ wanted, message, canSignIn, readsPrivate }: Props) {
  return (
    <>
      <Cover
        large
        title="Find the security holes in your app before strangers do"
        lead="Paste your link. See what is wrong and copy the fix."
        before={
          message && (
            <div className={styles.message}>
              <Notice urgent>{message}</Notice>
            </div>
          )
        }
        aside={<ScanArt />}
      >
        <RepoForm wanted={wanted} canSignIn={canSignIn} />
        {canSignIn && (
          <p className={styles.alternative}>
            Not sure of the link? <a href={AppPath.Login}>Sign in and pick your app from a list</a>
          </p>
        )}
        <LinkHelp />
      </Cover>
      <Checks />
      <Steps />
      <DesktopApp />
      <ClosingCall />
      <Container className={styles.end}>
        <FinePrint>
          {readsPrivate ? "We can read a private repo only after you choose it on GitHub, and you can take that back at any time." : "We ask GitHub for your public information only, so we can’t see private repos."} We can&rsquo;t change your code, and we don&rsquo;t keep a copy.
        </FinePrint>
      </Container>
    </>
  );
}
