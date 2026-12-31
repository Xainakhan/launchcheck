import type { ReactNode } from "react";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Sheet } from "@/components/ui/Sheet";
import type { Report } from "@/scanner/types";
import { CheckTiles } from "./CheckTiles";
import { CopyButton } from "./CopyButton";
import { FindingList } from "./FindingList";
import { headline, promptForAll } from "./report-copy";
import styles from "./ReportView.module.css";
import type { Source } from "./source";

interface Props {
  report: Report;
  name: string;
  /** Where the code is on GitHub. Without it, places are shown as plain text. */
  source?: Source;
  /** Buttons above the title. */
  toolbar?: ReactNode;
  /** What was left out of this check, shown under the report. */
  leftOut?: ReactNode;
}

export function ReportView({ report, name, source, toolbar, leftOut }: Props) {
  const { title, text } = headline(report);
  return (
    <article>
      <Cover subject={name} title={title} lead={text} before={toolbar}>
        {report.findings.length > 1 && (
          <div className={styles.all}>
            <CopyButton text={promptForAll(report.findings)} label={`Copy the fixes for all ${report.findings.length} problems`} />
          </div>
        )}
      </Cover>
      <Sheet>
        <CheckTiles report={report} />
        {report.findings.length > 0 && <FindingList findings={report.findings} source={source} />}
        {leftOut && <FinePrint>{leftOut}</FinePrint>}
        <FinePrint>
          We read {report.filesRead} {report.filesRead === 1 ? "file" : "files"} as they are now. We don&rsquo;t look at older versions, where a deleted key can still be found. We read code without running it, so a problem here can be a false alarm,
          and we can miss real ones.
        </FinePrint>
      </Sheet>
    </article>
  );
}
