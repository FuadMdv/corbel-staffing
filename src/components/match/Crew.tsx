import Link from "next/link";
import type { MatchView } from "@/server/board";

type CrewProps = { seats: MatchView["crew"]; openSeatId: string };
const EMPTY = { open: "Empty seat", asking: "Being asked", reply: "New reply" };

/** Every seat of this shift. A click opens that seat. */
export function Crew({ seats, openSeatId }: CrewProps) {
  return (
    <div className="crew">
      <ul>
        {seats.map((seat) => (
          <li key={seat.id}>
            <Link href={`/match?seat=${seat.id}`} aria-current={seat.id === openSeatId ? "true" : undefined} data-empty={!seat.worker || undefined}>{seat.worker ?? EMPTY[seat.state]}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
