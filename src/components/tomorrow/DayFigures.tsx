import { CalendarClock, CircleDollarSign, MessageSquareText, UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { emptySeats } from "@/lib/coverage";
import { count, dollars, percent } from "@/lib/format";
import type { BoardView } from "@/server/board";

/** The day in four figures. Only a manager gets the last one. */
export function DayFigures({ board: { shifts, figures, margin } }: { board: BoardView }) {
  const short = shifts.filter((shift) => emptySeats(shift).length).length;
  const replies = shifts.flatMap(emptySeats).filter(({ state }) => state === "reply").length;
  return (
    <ul className="day-figures">
      <Figure icon={<CalendarClock />} name="Shifts to fill" note={`of ${shifts.length} in the day`} value={short} />
      <Figure icon={<UsersRound />} name="People booked" note={`for ${count(figures.seats, "seat")}`} value={figures.filled} />
      <Figure icon={<MessageSquareText />} name="Being asked" note={replies ? `${replies} wrote back` : "No reply yet"} value={figures.asked} />
      {margin && <Figure icon={<CircleDollarSign />} name="We keep" note={`${percent(margin.share)} of the bill`} value={dollars(margin.amount)} />}
    </ul>
  );
}

const Figure = ({ icon, name, note, value }: { icon: ReactNode; name: string; note: string; value: ReactNode }) => (
  <li><i>{icon}</i><p>{name}<small>{note}</small></p><strong>{value}</strong></li>
);
