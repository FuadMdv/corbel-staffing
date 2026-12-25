import { ChartNoAxesColumn } from "lucide-react";
import { ColumnChart } from "@/components/charts/ColumnChart";
import { CardHead } from "@/components/ui";
import { dollars } from "@/lib/format";
import { monthDay } from "@/lib/time";
import type { MarginView } from "@/server/company";

type WeekChartProps = { weeks: MarginView["weeks"]; selected: string; onChoose: (weekStart: string) => void };

/** Eight closed weeks and what was kept in each. A press opens a week above. */
export function WeekChart({ weeks, selected, onChoose }: WeekChartProps) {
  const columns = weeks.map((week, i) => ({ id: week.weekStart, label: monthDay(week.weekStart), isMainLabel: i % 3 === 0, value: week.margin / 100, tip: `${monthDay(week.weekStart)}: ${dollars(week.margin)}` }));
  return (
    <section className="card">
      <CardHead icon={<ChartNoAxesColumn />} title="Margin by week" />
      <ColumnChart title="Margin by week" columns={columns} selectedId={selected} onSelect={onChoose} formatTick={(value) => dollars(value * 100)} />
    </section>
  );
}
