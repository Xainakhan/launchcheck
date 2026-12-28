import type { Metadata } from "next";
import { ReportView } from "@/components/ReportView";
import { shop } from "@/samples";
import { scan } from "@/scanner";

export const metadata: Metadata = { title: "Example report | Launchcheck" };

export default function Example() {
  return <ReportView report={scan(new Map(Object.entries(shop.files)))} name="An example shop" />;
}
