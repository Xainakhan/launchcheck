import styles from "./SiteHeader.module.css";

export function BrandMark() {
  return (
    <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
      <path className={styles.lines} d="M4 8h12M4 16h8M4 24h12" />
      <path className={styles.tick} d="m16 16 4 5 8-11" />
    </svg>
  );
}
