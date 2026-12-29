import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Notice } from "@/components/ui/Notice";
import { AppPath } from "@/lib/paths";
import styles from "./Landing.module.css";
import { ReportPreview } from "./ReportPreview";

const LOOKS_FOR = [
  { name: "Exposed keys", about: "Passwords and API keys that anyone could copy from your code." },
  { name: "Open doors", about: "Pages, routes and database tables that work without logging in." },
  { name: "Input and limits", about: "Forms that save anything, and features that bots could call all day." },
];

const STEPS = [
  { name: "Pick a repo", about: "Sign in with GitHub and choose one of your repos." },
  { name: "Read the report", about: "The most urgent problem comes first, explained in plain words." },
  { name: "Paste the prompt", about: "Each problem has a prompt for your AI coding tool that fixes it." },
];

function SignIn({ canSignIn }: { canSignIn: boolean }) {
  if (!canSignIn) return <Notice>Sign-in is not set up yet. Add the three settings from the README to switch it on.</Notice>;
  return <ButtonLink href={AppPath.Login}>Sign in with GitHub</ButtonLink>;
}

export function Landing({ message, canSignIn, readsPrivate }: { message?: string; canSignIn: boolean; readsPrivate: boolean }) {
  return (
    <>
      <Cover
        title="Is your AI-built app ready to go online?"
        lead="Pick one of your GitHub repos. We look for the mistakes that AI tools often leave behind, and give you the prompt to fix each one."
        before={
          message && (
            <div className={styles.message}>
              <Notice urgent>{message}</Notice>
            </div>
          )
        }
        aside={<ReportPreview />}
      >
        <div className={styles.actions}>
          <SignIn canSignIn={canSignIn} />
          <Link className={styles.example} href={AppPath.Example}>
            See an example report
          </Link>
        </div>
      </Cover>
      <Container className={styles.sections}>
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
        <FinePrint>
          {readsPrivate ? "We can read a private repo only after you choose it on GitHub, and you can take that back at any time." : "We ask GitHub for your public information only, so we can’t see private repos."} We can&rsquo;t change your code, and we don&rsquo;t keep a copy.
        </FinePrint>
      </Container>
    </>
  );
}
