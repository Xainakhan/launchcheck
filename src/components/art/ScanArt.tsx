"use client";
import type { Icon } from "@phosphor-icons/react";
import { CheckIcon, DoorOpenIcon, GaugeIcon, KeyIcon, PauseIcon, PlayIcon } from "@phosphor-icons/react/dist/ssr";
import { useState } from "react";
import { CodeSheet, NoteRow } from "./CodeSheet";
import styles from "./ScanArt.module.css";

function Note({ label, Icon }: { label: string; Icon: Icon }) {
  return (
    <span className={styles.note}>
      <span className={styles.problem}>
        <Icon size={16} weight="bold" />
        {label}
      </span>
      <span className={styles.fixed}>
        <CheckIcon size={16} weight="bold" />
        Fixed
      </span>
    </span>
  );
}

const NOTES = {
  [NoteRow.First]: <Note label="Exposed key" Icon={KeyIcon} />,
  [NoteRow.Second]: <Note label="Open door" Icon={DoorOpenIcon} />,
  [NoteRow.Third]: <Note label="No limit" Icon={GaugeIcon} />,
};

/** Shows in one glance what Launchcheck does: it goes over the code, finds mistakes, and they get fixed. */
export function ScanArt() {
  const [paused, setPaused] = useState(false);
  const Toggle = paused ? PlayIcon : PauseIcon;
  return (
    <div className={styles.art} data-paused={paused}>
      <div className={styles.head}>
        Your code
        <button type="button" className={styles.toggle} aria-label={paused ? "Play the animation" : "Pause the animation"} onClick={() => setPaused(!paused)}>
          <Toggle size={16} weight="fill" />
        </button>
      </div>
      <div aria-hidden="true">
        <CodeSheet notes={NOTES} />
      </div>
    </div>
  );
}
