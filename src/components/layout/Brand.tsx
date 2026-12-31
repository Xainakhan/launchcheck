import styles from "./Brand.module.css";

/** The logo and the name. */
export function Brand() {
  return (
    <span className={styles.brand}>
      <svg className={styles.mark} viewBox="0 0 32 32" aria-hidden="true">
        <path className={styles.lines} d="M4 8h12M4 16h8M4 24h12" />
        <path className={styles.tick} d="m16 16 4 5 8-11" pathLength={1} />
      </svg>
      Launchcheck
    </span>
  );
}
