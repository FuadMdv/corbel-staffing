import { Car, CircleDollarSign, House, Undo2 } from "lucide-react";
import { Avatar } from "@/components/ui";
import { money } from "@/lib/format";
import type { SeatView } from "@/server/board";

type FilledSeatProps = { worker: NonNullable<SeatView["worker"]>; isBusy: boolean; onRelease: () => void };

/** The person who has the seat. */
export function FilledSeat({ worker, isBusy, onRelease }: FilledSeatProps) {
  return (
    <>
      <div className="person-line">
        <Avatar name={worker.name} />
        <h3>{worker.name}</h3>
      </div>
      <ul className="reasons">
        <li><House />Lives in {worker.district}</li>
        <li><Car />{worker.driveMinutes} min drive</li>
      </ul>
      <footer className="seat-footer">
        <p><CircleDollarSign />Margin <strong>{money(worker.margin.margin)}</strong></p>
        <button className="btn" disabled={isBusy} onClick={onRelease}><Undo2 />Take off this shift</button>
      </footer>
    </>
  );
}
