"use client";

import { ClipboardList } from "lucide-react";
import { useState } from "react";
import { FillBar } from "@/components/charts/FillBar";
import { RoleIcon } from "@/components/RoleIcon";
import { CardHead } from "@/components/ui";
import { emptySeats, splitShifts } from "@/lib/coverage";
import { count, plainRange } from "@/lib/format";
import { ROLES } from "@/lib/roles";
import type { BoardShift } from "@/server/board";

type ShiftTableProps = { shifts: BoardShift[]; openShiftId: string | null; onOpen: (shift: BoardShift) => void };

const missingText = (shift: BoardShift) => count(emptySeats(shift).length, ...ROLES[shift.roleId].people);

/** Somebody who was asked about a seat of this shift. A reply comes first, because a person has to read it. */
function askedText(shift: BoardShift) {
  const waiting = emptySeats(shift).filter((seat) => seat.asked);
  const seat = waiting.find((s) => s.state === "reply") ?? waiting[0];
  return seat && (seat.state === "reply" ? `${seat.asked} wrote back` : `Asking ${seat.asked}`);
}

/** Shifts that need people. Full ones open with the button above. */
export function ShiftTable({ shifts, openShiftId, onOpen }: ShiftTableProps) {
  const [showsFull, setShowsFull] = useState(false);
  const { short, full } = splitShifts(shifts, openShiftId);
  const rows = showsFull ? shifts : short;

  return (
    <section className="card shifts">
      <CardHead icon={<ClipboardList />} title={showsFull ? "All shifts" : "Shifts to fill"}>
        {full.length > 0 && <button className="link" onClick={() => setShowsFull(!showsFull)}>{showsFull ? "Hide full shifts" : `Show ${count(full.length, "full shift")}`}</button>}
      </CardHead>
      <table>
        <thead className="sr-only">
          <tr><th>Place</th><th>Hours</th><th>Seats filled</th><th>Missing</th></tr>
        </thead>
        <tbody>
          {rows.map((shift) => {
            const isFull = !emptySeats(shift).length;
            const missing = isFull ? "Full" : missingText(shift);
            const hours = plainRange(shift.startsAt, shift.endsAt);
            return (
              <tr key={shift.id} data-open={shift.id === openShiftId || undefined}>
                <td>
                  <button aria-pressed={shift.id === openShiftId} onClick={() => onOpen(shift)}>
                    <RoleIcon role={shift.roleId} />
                    <span>{shift.site}<small>{missing}</small><small>{askedText(shift) ?? hours}</small></span>
                  </button>
                </td>
                <td>{hours}</td>
                <td><FillBar filled={shift.seats.length - emptySeats(shift).length} seats={shift.seats.length} /></td>
                <td>{isFull ? <span className="quiet">Full</span> : missing}{askedText(shift) && <small>{askedText(shift)}</small>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
