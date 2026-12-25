import { chartTop } from "@/lib/scale";

export type Column = {
  id: string;
  /** Empty when the axis would get crowded. */
  label: string;
  /** Also shown on a phone, where only a few labels fit. */
  isMainLabel?: boolean;
  value: number;
  /** What was missing, stacked in red on top of the value. */
  missing?: number;
  /** The exact numbers in words. */
  tip: string;
};

type ColumnChartProps = {
  title: string;
  columns: Column[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  formatTick?: (value: number) => string;
};

/** Columns over a scale with three lines. Pressing a column selects it, and its exact numbers stand above it. */
export function ColumnChart({ title, columns, selectedId, onSelect, formatTick = String }: ColumnChartProps) {
  const top = chartTop(Math.max(...columns.map((c) => c.value + (c.missing ?? 0))));
  const height = (value: number) => ({ height: `${(value / top) * 100}%` });
  return (
    <div className="chart" role="group" aria-label={title}>
      <div className="chart-scale" aria-hidden="true">
        {[top, top / 2, 0].map((tick) => <span key={tick}>{formatTick(tick)}</span>)}
      </div>
      <div className="chart-columns">
        {columns.map(({ id, label, isMainLabel, value, missing = 0, tip }) => (
          <button key={id} aria-pressed={id === selectedId} aria-label={tip} onClick={() => onSelect(id)}>
            <span className="chart-plot">
              <span className="chart-tip">{tip}</span>
              {missing > 0 && <i data-missing style={height(missing)} />}
              {value > 0 && <i style={height(value)} />}
            </span>
            <span className="chart-label" data-main={isMainLabel || undefined}>{label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
