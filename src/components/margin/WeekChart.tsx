import { ChartNoAxesColumn } from "lucide-react";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { CardHead } from "@/components/ui";
import { dollars } from "@/lib/format";
import { monthDay } from "@/lib/time";
import type { MarginView } from "@/server/company";

type WeekChartProps = { weeks: MarginView["weeks"]; selected: string; onChoose: (weekStart: string) => void };

/** The panel is narrow, so every third week is named, counted back from the last. */
const LABEL_EVERY = 3;

/** Eight closed weeks and what was kept in each. A press opens a week. */
export function WeekChart({ weeks, selected, onChoose }: WeekChartProps) {
  const columns = weeks.map((week, i) => ({ id: week.weekStart, label: (weeks.length - 1 - i) % LABEL_EVERY ? "" : monthDay(week.weekStart), isMainLabel: true, value: week.margin / 100, tip: `${monthDay(week.weekStart)}: ${dollars(week.margin)}` }));
  return (
    <section className="card week-chart">
      <CardHead icon={<ChartNoAxesColumn />} title="Margin by week" />
      <ColumnChart title="Margin by week" columns={columns} selectedId={selected} onSelect={onChoose} formatTick={(value) => dollars(value * 100)} />
    </section>
  );
}
