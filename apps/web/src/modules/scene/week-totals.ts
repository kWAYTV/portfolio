import type { ContributionDay } from "@repo/github";

const WEEK = 7;

/** The contribution year as one total per calendar week, oldest first. */
export function weekTotals(days: ContributionDay[]): number[] {
  const offset = days[0]?.weekday ?? 0;
  const totals: number[] = [];
  for (const [index, day] of days.entries()) {
    const week = Math.floor((index + offset) / WEEK);
    totals[week] = (totals[week] ?? 0) + day.count;
  }
  return totals;
}
