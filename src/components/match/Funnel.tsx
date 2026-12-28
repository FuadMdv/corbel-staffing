import type { Rule } from "@/lib/candidates";
import type { sieve } from "@/lib/sieve";
import type { SeatView } from "@/server/board";

export type Step = ReturnType<typeof sieve<SeatView["excluded"][number]>>[number];
/** What is open: one rule, or the people who are left. */
export type Row = Rule | "left";

type FunnelProps = { steps: Step[]; open: Row; onOpen: (row: Row) => void };

/** How many people each rule stopped. A press opens their names below. */
export const Funnel = ({ steps, open, onOpen }: FunnelProps) => (
  <div className="funnel">
    {steps.map(({ id, label, people }) => <button key={id} className="tile" aria-pressed={open === id} onClick={() => onOpen(id)}><strong>{people.length}</strong>{label}</button>)}
  </div>
);
