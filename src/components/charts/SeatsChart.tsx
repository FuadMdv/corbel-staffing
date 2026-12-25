import { shortDate, monthDay, weekdayOf } from "@/lib/time";
import { ColumnChart } from "./ColumnChart";

export type SeatDay = { date: string; seats: number; filled: number };

type SeatsChartProps = { title: string; days: SeatDay[]; selected: string | null; onSelect: (date: string) => void };

/** Up to this many days, every column has room for its date. */
const DAYS_WITH_LABELS = 14;

/** Seats of each day: filled ones, and on top of them the empty ones. Days without orders are left out. */
export function SeatsChart({ title, days, selected, onSelect }: SeatsChartProps) {
  const ordered = days.filter((day) => day.seats > 0);
  const columns = ordered.map(({ date, seats, filled }) => {
    const isMonday = weekdayOf(date) === 0;
    return {
      id: date,
      label: isMonday || ordered.length <= DAYS_WITH_LABELS ? monthDay(date) : "",
      isMainLabel: isMonday,
      value: filled,
      missing: seats - filled,
      tip: `${shortDate(date)}: ${filled} of ${seats}`,
    };
  });
  return <ColumnChart title={title} columns={columns} selectedId={selected} onSelect={onSelect} />;
}

export const SeatsLegend = () => <p className="legend"><span>Filled</span><span data-missing>Empty</span></p>;
