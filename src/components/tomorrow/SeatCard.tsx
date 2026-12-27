"use client";

import { CircleCheck, Hourglass, UserRoundCheck, UserRoundX } from "lucide-react";
import Link from "next/link";
import { FilledSeat } from "@/components/seat/FilledSeat";
import { OfferQueue } from "@/components/seat/OfferQueue";
import { useSeatActions } from "@/components/seat/useSeatActions";
import { Avatar, CardHead } from "@/components/ui";
import { ROLES } from "@/lib/roles";
import type { BoardShift, SeatView } from "@/server/board";
import { Match } from "./Match";

const NEXT_SHOWN = 3;

type SeatCardProps = {
  shift: BoardShift;
  seat: SeatView;
  /** Another seat was picked and is still loading, so nothing here may be pressed. */
  isOutdated: boolean;
  onOpenSeat: (seatId: string) => void;
  onChanged: () => Promise<void>;
};

function titleOf(seat: SeatView, { roleId }: BoardShift) {
  if (seat.worker) return { title: "Booked", icon: <CircleCheck /> };
  if (seat.isAsking) return { title: "Being asked", icon: <Hourglass /> };
  return seat.candidates.length ? { title: `Best ${ROLES[roleId].people[0]} to ask`, icon: <UserRoundCheck /> } : { title: "Nobody can come", icon: <UserRoundX /> };
}

/** One seat of the chosen shift: who should take it, who is being asked, or who has it. Below, the rest of the crew. */
export function SeatCard({ shift, seat, isOutdated, onOpenSeat, onChanged }: SeatCardProps) {
  const { isBusy, error, send, answer, askNext, release } = useSeatActions(seat.id, onChanged);
  const [best, ...rest] = seat.candidates;
  const nextInLine = seat.worker || seat.isAsking ? [] : rest.slice(0, NEXT_SHOWN);
  const others = shift.seats.filter((s) => s.id !== seat.id && s.worker);

  return (
    <aside className="card seat-card" aria-label="Chosen shift" inert={isOutdated}>
      <CardHead {...titleOf(seat, shift)}>
        {!seat.worker && <Link className="link" href={`/match?seat=${seat.id}`}>See all</Link>}
      </CardHead>
      {error && <p className="bad" role="alert">{error}</p>}

      {seat.worker ? (
        <FilledSeat worker={seat.worker} isBusy={isBusy} onRelease={release} />
      ) : seat.isAsking ? (
        <OfferQueue seat={seat} isBusy={isBusy} onAnswer={answer} onAskNext={askNext} />
      ) : (
        best && <Match person={best} isBusy={isBusy} onSend={() => send(best.id)} />
      )}

      {nextInLine.length > 0 && (
        <section className="crew-list">
          <h3>Next in line</h3>
          <ul>
            {nextInLine.map(({ id, name, score }) => <li key={id}><Link href={`/match?seat=${seat.id}`}><Avatar name={name} />{name}<b>{score.total}</b></Link></li>)}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="crew-list">
          <h3>Also on this shift</h3>
          <ul>
            {others.map(({ id, worker }) => <li key={id}><button onClick={() => onOpenSeat(id)}><Avatar name={worker!} />{worker}</button></li>)}
          </ul>
        </section>
      )}
    </aside>
  );
}
