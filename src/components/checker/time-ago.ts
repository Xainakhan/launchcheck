import { DAY_MS } from "@/lib/time";

const MONTH_DAYS = 30;
const LONGEST_MONTH_DAYS = 31;
const YEAR_DAYS = 365;

const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "yesterday", "3 months ago". */
export function timeAgo(iso: string, now = Date.now()): string {
  const days = Math.max(0, Math.floor((now - Date.parse(iso)) / DAY_MS));
  if (days < LONGEST_MONTH_DAYS) return format.format(-days, "day");
  if (days < YEAR_DAYS) return format.format(-Math.floor(days / MONTH_DAYS), "month");
  return format.format(-Math.floor(days / YEAR_DAYS), "year");
}
