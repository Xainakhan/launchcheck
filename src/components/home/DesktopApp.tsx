import { DownloadSimpleIcon } from "@phosphor-icons/react/dist/ssr";
import { Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { Section } from "@/components/ui/Section";
import { DESKTOP_DOWNLOAD, HomePart } from "@/lib/paths";
import styles from "./DesktopApp.module.css";

const STEPS = ["Download the app and open it. There is nothing to install.", "Choose the folder that holds your app's code.", "Read the report and copy the fixes."];

/** For people whose app is not on GitHub: the same check, on their own computer. */
export function DesktopApp() {
  return (
    <Section id={HomePart.Desktop} title="Not on GitHub? Check a folder on your computer">
      <Reveal className={styles.panel}>
        <ol className={styles.steps}>
          {STEPS.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className={styles.get}>
          <ButtonLink href={DESKTOP_DOWNLOAD}>
            <DownloadSimpleIcon size={20} />
            Download for Windows
          </ButtonLink>
          <p className={styles.note}>Free, about 100 MB. You don&rsquo;t need an account, and your code stays on your computer.</p>
        </div>
        <details className={styles.warning}>
          <summary>Windows shows a warning</summary>
          <p>Windows warns about new apps that don&rsquo;t have a paid publisher certificate, and ours doesn&rsquo;t have one yet. If you downloaded the app from this page, press &ldquo;More info&rdquo;, then &ldquo;Run anyway&rdquo;.</p>
        </details>
      </Reveal>
    </Section>
  );
}
