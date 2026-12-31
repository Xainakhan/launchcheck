import type { ReactNode } from "react";
import { cx } from "@/components/ui/cx";
import styles from "./CodeSheet.module.css";

/** Each row is a line of code, drawn as bars. The numbers are widths, and a row can start further in. */
const ROWS: { indent?: 1 | 2; bars: (1 | 2 | 3 | 4)[] }[] = [
  { bars: [2, 4] },
  { bars: [2, 3, 1] },
  { bars: [3, 1, 4] },
  { indent: 1, bars: [1, 3] },
  { indent: 1, bars: [3, 2, 2] },
  { indent: 2, bars: [2, 3] },
  { indent: 2, bars: [4] },
  { indent: 1, bars: [2, 1, 3] },
  { bars: [1] },
  { bars: [3, 3] },
  { indent: 1, bars: [2, 3, 1] },
  { indent: 1, bars: [3] },
];

/** Rows that can carry a note. CodeSheet.module.css says when the sweep reaches each of them. */
export enum NoteRow {
  First = 1,
  Second = 5,
  Third = 10,
}

interface Props {
  /** Rows with a note turn to the accent colour as the sweep passes. */
  notes?: Partial<Record<NoteRow, ReactNode>>;
  /** Sweeps without a break, for while a check is running. */
  busy?: boolean;
}

/** A drawing of a file of code, with a line that sweeps over it. */
export function CodeSheet({ notes = {}, busy = false }: Props) {
  return (
    <div className={cx(styles.sheet, busy && styles.busy)}>
      {ROWS.map(({ indent, bars }, row) => {
        const note = notes[row as NoteRow];
        return (
          <div key={row} className={cx(styles.row, !!note && styles.marked)} data-indent={indent} data-row={note ? row : undefined}>
            {bars.map((width, i) => (
              <i key={i} data-width={width} />
            ))}
            {note}
          </div>
        );
      })}
      <div className={styles.sweep} />
    </div>
  );
}
