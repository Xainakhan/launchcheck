import Link from "next/link";
import { Button, ButtonVariant } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AppPath } from "@/lib/paths";
import styles from "./SiteHeader.module.css";

function BrandMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
      <path className={styles.lines} d="M4 8h12M4 16h8M4 24h12" />
      <path className={styles.tick} d="m16 16 4 5 8-11" />
    </svg>
  );
}

export function SiteHeader({ login }: { login?: string }) {
  return (
    <div className={styles.header}>
      <Container className={styles.bar}>
        <Link href={AppPath.Home} className={styles.brand}>
          <BrandMark />
          Launchcheck
        </Link>
        {login && (
          <form action={AppPath.Logout} method="post" className={styles.account}>
            <span className={styles.login}>{login}</span>
            <Button type="submit" variant={ButtonVariant.Quiet}>
              Sign out
            </Button>
          </form>
        )}
      </Container>
    </div>
  );
}
