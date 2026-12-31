import Link from "next/link";
import { Button, ButtonVariant } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { AppPath } from "@/lib/paths";
import { BrandMark } from "./BrandMark";
import styles from "./SiteHeader.module.css";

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
