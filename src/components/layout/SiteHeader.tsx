import Link from "next/link";
import { Button, ButtonLink, ButtonVariant } from "@/components/ui/Button";
import { AppPath, HomePart, toPart } from "@/lib/paths";
import { Brand } from "./Brand";
import styles from "./SiteHeader.module.css";
import { TopBar } from "./TopBar";

const PARTS = [
  { part: HomePart.Checks, name: "What we look for" },
  { part: HomePart.How, name: "How it works" },
  { part: HomePart.Desktop, name: "Desktop app" },
];

function Account({ login }: { login: string }) {
  return (
    <form action={AppPath.Logout} method="post" className={styles.account}>
      <span className={styles.login}>{login}</span>
      <Button type="submit" variant={ButtonVariant.Quiet}>
        Sign out
      </Button>
    </form>
  );
}

interface Props {
  /** The name of the person who is signed in. */
  login?: string;
  canSignIn: boolean;
}

export function SiteHeader({ login, canSignIn }: Props) {
  return (
    <TopBar>
      <Link href={AppPath.Home} className={styles.home}>
        <Brand />
      </Link>
      {login ? (
        <Account login={login} />
      ) : (
        <nav className={styles.nav} aria-label="Main">
          {PARTS.map(({ part, name }) => (
            <a key={part} className={styles.part} href={toPart(part)}>
              {name}
            </a>
          ))}
          {canSignIn && (
            <ButtonLink href={AppPath.Login} variant={ButtonVariant.Quiet}>
              Sign in
            </ButtonLink>
          )}
        </nav>
      )}
    </TopBar>
  );
}
