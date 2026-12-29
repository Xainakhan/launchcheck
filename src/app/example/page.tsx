import type { Metadata } from "next";
import { ReportView } from "@/components/report/ReportView";
import { EXAMPLE_NAME, exampleReport } from "@/samples/example-report";

export const metadata: Metadata = { title: "Example report | Launchcheck" };

export default function Example() {
  return <ReportView report={exampleReport} name={EXAMPLE_NAME} />;
}
