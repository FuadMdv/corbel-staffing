import type { CSSProperties } from "react";
import { RoleIcon } from "@/components/RoleIcon";
import { Seat } from "@/components/seat/Seat";
import { emptySeats, lanesOf } from "@/lib/coverage";
import { count, plainRange } from "@/lib/format";
import { ROLES } from "@/lib/roles";
import { clockText, fromMinutes, HOUR, toMinutes } from "@/lib/time";
import type { BoardShift } from "@/server/board";

/** One column of the plan. Shifts start and end on the half hour. */
const STEP = HOUR / 2;
const HOURS_BETWEEN_MARKS = 4;

type DayPlanProps = { shifts: BoardShift[]; openShiftId: string | null; onOpen: (shift: BoardShift) => void };

/** The day from the first shift to the last. A bar is as long as its shift and holds its seats, the empty ones too. */
export function DayPlan({ shifts, openShiftId, onOpen }: DayPlanProps) {
  const from = Math.floor(Math.min(...shifts.map((s) => toMinutes(s.startsAt))) / HOUR) * HOUR;
  const until = Math.ceil(Math.max(...shifts.map((s) => toMinutes(s.endsAt))) / HOUR) * HOUR;
  const columnOf = (minutes: number) => (minutes - from) / STEP + 1;
  const lanes = lanesOf(shifts);

  const chosen = shifts.find(({ id }) => id === openShiftId);

  const marks: number[] = [];
  const markStep = HOURS_BETWEEN_MARKS * HOUR;
  for (let mark = Math.ceil(from / markStep) * markStep; mark < until; mark += markStep) marks.push(mark);

  return (
    <section className="plan" aria-label="Shifts of the day" style={{ "--steps": (until - from) / STEP } as CSSProperties}>
      {marks.map((mark) => (
        <p key={mark} className="plan-mark" aria-hidden="true" style={{ gridColumnStart: columnOf(mark) }}>{clockText(fromMinutes(mark)).replace(":00", "")}</p>
      ))}
      {chosen && <p className="plan-start" aria-hidden="true" style={{ gridColumnStart: columnOf(toMinutes(chosen.startsAt)) }}><b>{clockText(chosen.startsAt).replace(":00", "")}</b></p>}
      {shifts.map((shift, i) => (
        <ShiftBar
          key={shift.id} shift={shift} isOpen={shift.id === openShiftId} onOpen={() => onOpen(shift)}
          place={{ gridRow: lanes[i] + 2, gridColumn: `${columnOf(toMinutes(shift.startsAt))} / ${columnOf(toMinutes(shift.endsAt))}` }}
        />
      ))}
    </section>
  );
}

type ShiftBarProps = { shift: BoardShift; isOpen: boolean; place: CSSProperties; onOpen: () => void };

function ShiftBar({ shift, isOpen, place, onOpen }: ShiftBarProps) {
  const missing = emptySeats(shift).length;
  const { people } = ROLES[shift.roleId];
  const label = `${shift.site}, ${missing ? `needs ${count(missing, ...people)}` : count(shift.seats.length, ...people)}`;
  return (
    <button className="tile shift-bar" style={place} aria-pressed={isOpen} aria-label={label} data-short={missing > 0 || undefined} onClick={onOpen}>
      <span className="shift-top">
        <RoleIcon role={shift.roleId} />
        <b>{shift.site}</b>
        <small>{plainRange(shift.startsAt, shift.endsAt)}</small>
      </span>
      <span className="seats">{shift.seats.map((seat) => <Seat key={seat.id} worker={seat.worker} state={seat.state} />)}</span>
    </button>
  );
}
