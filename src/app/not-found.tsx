import { ButtonLink } from "@/components/ui/Button";
import { Cover } from "@/components/ui/Cover";
import { AppPath } from "@/lib/paths";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <Cover title="This page does not exist" lead="The link may be old or mistyped.">
      <ButtonLink className={styles.action} href={AppPath.Home}>Go to the home page</ButtonLink>
    </Cover>
  );
}
