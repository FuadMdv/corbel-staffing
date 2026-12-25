import { CircleDollarSign, Hourglass, Percent, UserRoundX } from "lucide-react";
import type { ReactNode } from "react";
import { dollars, percent } from "@/lib/format";
import type { BoardView } from "@/server/board";

/** The day in three figures. A recruiter does not get the margin and sees how many people are being asked. */
export function DayFigures({ figures: { seats, filled, open, asked }, margin }: BoardView) {
  return (
    <dl className="card day-figures">
      <Figure icon={<UserRoundX />} name="Empty seats" value={open} note={margin && asked ? `${asked} being asked` : `of ${seats}`} />
      <Figure icon={<Percent />} name="Seats filled" value={`${Math.round((filled / seats) * 100)}%`} note={`${filled} of ${seats}`} />
      {margin ? (
        <Figure icon={<CircleDollarSign />} name="Day margin" value={dollars(margin.amount)} note={`${percent(margin.share)} of bill`} />
      ) : (
        <Figure icon={<Hourglass />} name="Being asked" value={asked} note={asked === 1 ? "seat" : "seats"} />
      )}
    </dl>
  );
}

function Figure({ icon, name, value, note }: { icon: ReactNode; name: string; value: ReactNode; note: string }) {
  return (
    <div>
      <dt>{icon}{name}</dt>
      <dd><strong>{value}</strong> {note}</dd>
    </div>
  );
}
