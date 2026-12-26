import Link from "next/link";
import { EMPTY_NAME, Seat } from "@/components/seat/Seat";
import type { MatchView } from "@/server/board";

type CrewProps = { seats: MatchView["crew"]; openSeatId: string };

/** Everybody on this shift. A click opens another seat. */
export function Crew({ seats, openSeatId }: CrewProps) {
  return (
    <section className="card crew" aria-label="Crew of this shift">
      <ul>
        {seats.map((seat) => (
          <li key={seat.id}>
            <Link href={`/match?seat=${seat.id}`} aria-current={seat.id === openSeatId ? "true" : undefined}>
              <Seat worker={seat.worker} state={seat.state} />
              <span className={seat.worker ? undefined : "bad"}>{seat.worker ?? EMPTY_NAME[seat.state]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
