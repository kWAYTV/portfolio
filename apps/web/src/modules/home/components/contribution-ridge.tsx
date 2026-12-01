import type { ContributionDay } from "@repo/github";
import { getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { RidgeFrame } from "@/modules/home/components/ridge-frame";

const WEEK = 7;
const WIDTH = 1600;
const HEIGHT = 256;
/** Headroom above the oldest week for its peaks. */
const TOP = 68;
const BOTTOM = 8;
const PEAK = 60;
/** Days sit this far apart, centred, so the whole week fits a phone screen. */
const DAY_GAP = 46;
const SPREAD = 20;
const STEP = 8;
const REACH = 240;

interface Week {
  counts: number[];
  start: string;
  total: number;
}

function toWeeks(days: ContributionDay[]): Week[] {
  const offset = days[0]?.weekday ?? 0;
  const weeks: Week[] = [];

  for (const [index, day] of days.entries()) {
    const at = Math.floor((index + offset) / WEEK);
    const week = weeks[at] ?? {
      counts: Array.from({ length: WEEK }, () => 0),
      start: day.date,
      total: 0,
    };
    weeks[at] = week;
    week.counts[day.weekday] = day.count;
    week.total += day.count;
  }

  return weeks;
}

/**
 * One week as a line: flat across the page, with a bump over each day as tall
 * as that day was busy (square-root scale, so quiet days still show). The path
 * runs on below the drawing so its paper fill hides the weeks behind it.
 */
function tracePath(week: Week, base: number, busiest: number) {
  const centre = WIDTH / 2;
  const points: string[] = [];

  if (week.total > 0) {
    for (let x = centre - REACH; x <= centre + REACH; x += STEP) {
      let lift = 0;
      for (const [day, count] of week.counts.entries()) {
        const distance = (x - centre - (day - 3) * DAY_GAP) / SPREAD;
        lift += Math.sqrt(count / busiest) * Math.exp(-(distance ** 2));
      }
      points.push(`L${x} ${(base - lift * PEAK).toFixed(1)}`);
    }
  }

  return `M0 ${base}${points.join("")}H${WIDTH}V${HEIGHT + 8}H0`;
}

/**
 * The home hero drawing: the contribution year as a ridgeline plot, rendered
 * to static SVG on the server. Oldest week at the back and faintest.
 */
export async function ContributionRidge({ days }: { days: ContributionDay[] }) {
  const locale = await getLocale();
  const t = await getTranslations("graph");
  const weeks = toWeeks(days);
  const busiest = Math.max(1, ...days.map((day) => day.count));
  const gap = (HEIGHT - TOP - BOTTOM) / Math.max(1, weeks.length - 1);
  const dates = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

  return (
    <RidgeFrame caption={t("ridge")} height={HEIGHT} width={WIDTH}>
      {weeks.map((week, index) => (
        <path
          d={tracePath(week, Math.round(TOP + index * gap), busiest)}
          data-label={t("week", {
            count: week.total,
            date: dates.format(new Date(`${week.start}T00:00:00Z`)),
          })}
          key={week.start}
          pathLength={1}
          strokeOpacity={(0.3 + 0.7 * (index / weeks.length)).toFixed(2)}
          style={{ "--i": index } as CSSProperties}
        />
      ))}
    </RidgeFrame>
  );
}
