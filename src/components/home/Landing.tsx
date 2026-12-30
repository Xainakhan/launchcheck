import { Container } from "@/components/ui/Container";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Notice } from "@/components/ui/Notice";
import { AppPath } from "@/lib/paths";
import styles from "./Landing.module.css";
import { LinkHelp } from "./LinkHelp";
import { RepoForm } from "./RepoForm";

const LOOKS_FOR = [
  { name: "Exposed keys", about: "Passwords and API keys that anyone could copy from your code." },
  { name: "Open doors", about: "Private pages and data that people can open without logging in." },
  { name: "Input and limits", about: "Forms that accept anything, and features that bots could use all day at your cost." },
];

const STEPS = [
  { name: "Paste your link", about: "Copy your app's address from GitHub and paste it in the box above." },
  { name: "Sign in with GitHub", about: "This shows us that the app is yours. We can read the code but not change it." },
  { name: "Fix what we find", about: "You get a list in plain words. Copy the prompt for each problem into the AI tool you built with." },
];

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
        title="Is your AI-built app ready to go online?"
        lead="Paste your link below. We look for the security mistakes that AI tools often leave behind, and tell you how to fix each one."
        before={
          message && (
            <div className={styles.message}>
              <Notice urgent>{message}</Notice>
            </div>
          )
        }
      >
        <RepoForm wanted={wanted} canSignIn={canSignIn} />
        {canSignIn && (
          <p className={styles.alternative}>
            Not sure of the link? <a href={AppPath.Login}>Sign in and pick your app from a list</a>
          </p>
        )}
        <LinkHelp />
      </Cover>
      <Container className={styles.sections}>
        <section>
          <h2 className={styles.heading}>How it works</h2>
          <ol className={styles.steps}>
            {STEPS.map(({ name, about }) => (
              <li key={name}>
                <h3>{name}</h3>
                <p>{about}</p>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className={styles.heading}>What we look for</h2>
          <dl className={styles.table}>
            {LOOKS_FOR.map(({ name, about }) => (
              <div key={name} className={styles.row}>
                <dt>{name}</dt>
                <dd>{about}</dd>
              </div>
            ))}
          </dl>
        </section>
        <FinePrint>
          {readsPrivate ? "We can read a private repo only after you choose it on GitHub, and you can take that back at any time." : "We ask GitHub for your public information only, so we can’t see private repos."} We can&rsquo;t change your code, and we don&rsquo;t keep a copy.
        </FinePrint>
      </Container>
    </>
  );
}
