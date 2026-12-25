import { ColumnChart } from "@/components/charts/ColumnChart";
import { count } from "@/lib/format";

type HoursLeftProps = { shiftsLeft: number[]; selected: number | null; onSelect: (shifts: number) => void };

const GROUPS = [5, 4, 3, 2, 1, 0];

/** How many people can still take five shifts this week, four, and so on. */
export function HoursLeft({ shiftsLeft, selected, onSelect }: HoursLeftProps) {
  const columns = GROUPS.map((left) => {
    const people = shiftsLeft.filter((n) => n === left).length;
    return { id: String(left), label: left ? String(left) : "None", isMainLabel: true, value: people, tip: `${left ? count(left, "shift") : "Full week"}: ${count(people, "person", "people")}` };
  });
  return <ColumnChart title="People by shifts left this week" columns={columns} selectedId={selected === null ? null : String(selected)} onSelect={(id) => onSelect(Number(id))} />;
}
