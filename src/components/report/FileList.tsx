import type { Place } from "@/scanner/types";
import { codeByFile } from "./code-by-file";
import styles from "./FileList.module.css";
import { FileView } from "./FileView";
import type { Source } from "./source";

const MAX_FILES = 25;

/** Every file a problem is in. */
export function FileList({ places, source }: { places: Place[]; source?: Source }) {
  const files = codeByFile(places);
  const left = files.length - MAX_FILES;
  return (
    <div className={styles.files}>
      {files.slice(0, MAX_FILES).map((code) => (
        <FileView key={code.file} code={code} source={source} />
      ))}
      {left > 0 && <p className={styles.more}>And {left === 1 ? "1 more file" : `${left} more files`}.</p>}
    </div>
  );
}
