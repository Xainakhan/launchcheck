import type { ReactNode } from "react";
import { Cover } from "@/components/ui/Cover";
import { FinePrint } from "@/components/ui/FinePrint";
import { Sheet } from "@/components/ui/Sheet";
import type { Report } from "@/scanner/types";
import { CheckTiles } from "./CheckTiles";
import { FindingList } from "./FindingList";
import { headline } from "./report-copy";
import type { Source } from "./source";

interface Props {
  report: Report;
  name: string;
  /** Where the code is on GitHub. Without it, places are shown as plain text. */
  source?: Source;
  /** Buttons above the title. */
  toolbar?: ReactNode;
}

export function ReportView({ report, name, source, toolbar }: Props) {
  const { title, text } = headline(report);
  return (
    <article>
      <Cover overlapped subject={name} title={title} lead={text} before={toolbar} />
      <Sheet>
        <CheckTiles report={report} />
        {report.findings.length > 0 && <FindingList findings={report.findings} source={source} />}
        <FinePrint>
          We read {report.filesRead} {report.filesRead === 1 ? "file" : "files"} as they are now. We don&rsquo;t look at older versions, where a deleted key can still be found. We read code without running it, so a problem here can be a false alarm,
          and we can miss real ones.
        </FinePrint>
      </Sheet>
    </article>
  );
}
