import type { Rule } from "@/lib/candidates";
import type { sieve } from "@/lib/sieve";
import type { SeatView } from "@/server/board";

export type Step = ReturnType<typeof sieve<SeatView["excluded"][number]>>[number];
/** The open number: one rule, or the people who are left. */
export type Row = Rule | "left";

type FunnelProps = { steps: Step[]; left: number; open: Row; onOpen: (row: Row) => void };

/** From everybody on file, minus the people each rule stopped, to those who can come. */
export function Funnel({ steps, left, open, onOpen }: FunnelProps) {
  const everyone = steps.reduce((sum, step) => sum + step.people.length, left);
  return (
    <div className="funnel">
      <p><strong>{everyone}</strong>On file</p>
      {steps.map((step) => (
        <button key={step.id} aria-pressed={open === step.id} onClick={() => onOpen(step.id)}><strong>−{step.people.length}</strong>{step.label}</button>
      ))}
      <button className="funnel-left" aria-pressed={open === "left"} onClick={() => onOpen("left")}><strong>{left}</strong>Can come</button>
    </div>
  );
}
