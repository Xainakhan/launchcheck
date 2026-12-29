import { fileUrl } from "@/lib/github-endpoints";
import type { Place } from "@/scanner/types";
import styles from "./PlaceList.module.css";
import type { Source } from "./source";

const MAX_SHOWN = 50;

function Location({ place: { file, line }, source }: { place: Place; source?: Source }) {
  const where = `${file}:${line}`;
  if (!source) return <code className={styles.where}>{where}</code>;
  return (
    <a className={styles.where} href={fileUrl(source.repo, source.branch, file, line)} target="_blank" rel="noreferrer">
      {where}
    </a>
  );
}

export function PlaceList({ places, source }: { places: Place[]; source?: Source }) {
  const hidden = places.length - MAX_SHOWN;
  return (
    <>
      <ul className={styles.places}>
        {places.slice(0, MAX_SHOWN).map((place, i) => (
          <li key={i}>
            <span>{place.label}</span>
            <Location place={place} source={source} />
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className={styles.more}>And {hidden} more.</p>}
    </>
  );
}
