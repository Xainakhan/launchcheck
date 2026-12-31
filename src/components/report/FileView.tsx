import { ArrowSquareOutIcon, FileCodeIcon } from "@phosphor-icons/react/dist/ssr";
import { fileUrl } from "@/lib/github-endpoints";
import type { CodeLine, FileCode } from "./code-by-file";
import styles from "./FileView.module.css";
import type { Source } from "./source";

/** A value the scanner has hidden, with the few characters it may show. */
const HIDDEN_VALUE = /([\w-]{0,6}•{4,})/;

function CodeText({ text }: { text: string }) {
  // The odd parts are the ones that the pattern matched.
  return text.split(HIDDEN_VALUE).map((part, i) =>
    i % 2 ? (
      <mark key={i} className={styles.hidden} title="Hidden, so nobody can copy it from this report">
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

function Line({ line: { number, text, problems, afterGap } }: { line: CodeLine }) {
  return (
    <>
      {afterGap && <div className={styles.gap}>⋯</div>}
      <div className={styles.line} data-problem={problems.length > 0}>
        <span className={styles.number}>{number}</span>
        <code className={styles.text}>
          <CodeText text={text} />
        </code>
      </div>
      {problems.map((problem, i) => (
        <p key={i} className={styles.problem}>
          <span>{problem}</span>
        </p>
      ))}
    </>
  );
}

/** One file with its problem lines marked, the way an editor would show it. */
export function FileView({ code: { file, places, lines }, source }: { code: FileCode; source?: Source }) {
  const numbers = [...new Set(places.map((p) => p.line))];
  return (
    <figure className={styles.file}>
      <figcaption className={styles.head}>
        <FileCodeIcon className={styles.icon} size={20} />
        <span className={styles.name}>{file}</span>
        <span className={styles.lines}>
          {numbers.length === 1 ? "Line" : "Lines"}{" "}
          {numbers.map((line, i) => (
            <span key={line}>
              {i > 0 && ", "}
              {source ? (
                <a href={fileUrl(source.repo, source.branch, file, line)} target="_blank" rel="noreferrer" aria-label={`Line ${line} of ${file} on GitHub`}>
                  {line}
                </a>
              ) : (
                line
              )}
            </span>
          ))}
          {source && <ArrowSquareOutIcon size={16} />}
        </span>
      </figcaption>
      {lines.length > 0 && (
        <div className={styles.code} tabIndex={0} role="region" aria-label={`Code in ${file}`}>
          <div className={styles.sheet}>
            {lines.map((line) => (
              <Line key={line.number} line={line} />
            ))}
          </div>
        </div>
      )}
    </figure>
  );
}
