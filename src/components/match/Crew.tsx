import Link from "next/link";
import { EMPTY_NAME, Seat } from "@/components/seat/Seat";
import type { MatchView } from "@/server/board";

type CrewProps = { seats: MatchView["crew"]; openSeatId: string; /** Only initials, for the top of a card. */ isSmall?: boolean };

/** Everybody on this shift. A click opens another seat. */
export function Crew({ seats, openSeatId, isSmall }: CrewProps) {
  return (
    <ul className={isSmall ? "crew-chips" : "crew"} aria-label="Crew of this shift">
      {seats.map((seat) => {
        const name = seat.worker ?? EMPTY_NAME[seat.state];
        return (
          <li key={seat.id}>
            <Link href={`/match?seat=${seat.id}`} title={name} aria-label={name} aria-current={seat.id === openSeatId ? "true" : undefined}>
              <Seat worker={seat.worker} state={seat.state} />
              {!isSmall && <span className={seat.worker ? undefined : "bad"}>{name}</span>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
