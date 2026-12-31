import styles from "./CheckArt.module.css";

/** A row of characters turns from readable to hidden. */
export function KeyArt() {
  return (
    <svg className={styles.art} viewBox="0 0 240 140">
      <rect className={styles.frame} x="20" y="42" width="200" height="56" rx="12" />
      <circle className={styles.accentLine} cx="48" cy="70" r="9" />
      <path className={styles.accentLine} d="M57 70h22m-7 0v8" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <g key={i} className={styles.secret}>
          <rect className={styles.shown} x={94 + i * 16} y="60" width="10" height="20" rx="2" />
          <circle className={styles.hidden} cx={99 + i * 16} cy="70" r="4" />
        </g>
      ))}
    </svg>
  );
}

/** A door stands open, then closes and gets its lock. */
export function DoorArt() {
  return (
    <svg className={styles.art} viewBox="0 0 240 140">
      <path className={styles.frame} d="M84 124V24a8 8 0 0 1 8-8h56a8 8 0 0 1 8 8v100" />
      <path className={styles.line} d="M56 124h128" />
      <g className={styles.door}>
        <path className={styles.panel} d="M92 24h56v100H92z" />
        <circle className={styles.knob} cx="138" cy="76" r="4" />
      </g>
      <g className={styles.lock}>
        <rect x="104" y="62" width="32" height="26" rx="6" />
        <path d="M111 62v-7a9 9 0 0 1 18 0v7" />
      </g>
    </svg>
  );
}

/** Requests rush in until a limit stops them. */
export function LimitArt() {
  return (
    <svg className={styles.art} viewBox="0 0 240 140">
      {[34, 58, 82, 106].map((y) => (
        <circle key={y} className={styles.request} cx="24" cy={y} r="7" />
      ))}
      <path className={styles.gate} d="M136 20v100" />
      <rect className={styles.frame} x="176" y="42" width="44" height="56" rx="10" />
      <path className={styles.line} d="M188 60h20M188 70h20M188 80h12" />
    </svg>
  );
}
