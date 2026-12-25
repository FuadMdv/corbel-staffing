"use client";

import { UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Drawer } from "@/components/Drawer";
import { FilledSeat } from "@/components/seat/FilledSeat";
import { OfferQueue } from "@/components/seat/OfferQueue";
import { useSeatActions } from "@/components/seat/useSeatActions";
import { PageHead } from "@/components/ui";
import { count, plainRange } from "@/lib/format";
import { sieve } from "@/lib/sieve";
import { longDate, shortDate } from "@/lib/time";
import type { MatchView } from "@/server/board";
import { CandidateTable } from "./CandidateTable";
import { Crew } from "./Crew";
import { Funnel, type Row } from "./Funnel";
import { PersonPanel } from "./PersonPanel";
import { RuledOut } from "./RuledOut";

const REFRESH_WHILE_ASKING = 30_000;

function titleFor({ seat }: MatchView) {
  if (seat.worker) return `${seat.worker.name} has this seat`;
  if (seat.isAsking) return `${count(seat.offers.filter((o) => o.status === "sent").length, "person is", "people are")} being asked`;
  const fit = seat.candidates.length;
  return fit ? `${count(fit, "person", "people")} can take this seat` : "Nobody can take this seat";
}

/** Everybody on file, checked against the rules for one seat: who fits and why, who does not and which rule stopped them. */
export function MatchScreen({ view }: { view: MatchView }) {
  const { seat, crew, openShifts } = view;
  const router = useRouter();
  const [row, setRow] = useState<Row>("left");
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [isCrewOpen, setIsCrewOpen] = useState(false);
  const { isBusy, error, send, answer, askNext, release } = useSeatActions(seat.id, () => router.refresh());

  useEffect(() => {
    if (!seat.isAsking) return;
    const timer = setInterval(() => router.refresh(), REFRESH_WHILE_ASKING);
    return () => clearInterval(timer);
  }, [seat.isAsking, router]);

  const steps = sieve(seat.excluded);
  const step = steps.find((s) => s.id === row);
  const person = seat.candidates.find((c) => c.id === pickedId) ?? seat.candidates[0];
  const isListed = openShifts.some((s) => s.id === seat.shiftId);

  return (
    <div className="page match">
      <PageHead title={titleFor(view)} note={`${seat.site}, ${seat.role.toLowerCase()}. ${longDate(seat.startsAt)}, ${plainRange(seat.startsAt, seat.endsAt)}`}>
        <button className="btn" onClick={() => setIsCrewOpen(true)}><UsersRound />{`Crew, ${crew.filter((s) => s.worker).length} of ${crew.length}`}</button>
        <select className="shift-picker" aria-label="Shift" value={seat.shiftId} onChange={(e) => router.push(`/match?seat=${openShifts.find((s) => s.id === e.target.value)?.seatId}`)}>
          {!isListed && <option value={seat.shiftId}>{`${seat.site}, ${seat.role.toLowerCase()}, full`}</option>}
          {openShifts.map((s) => <option key={s.id} value={s.id}>{`${shortDate(s.startsAt).split(",")[0]}, ${s.role.toLowerCase()}, ${s.site}, ${s.empty} empty`}</option>)}
        </select>
      </PageHead>
      {error && <p className="bad" role="alert">{error}</p>}

      <div className="match-columns">
        {!seat.worker && (
          <section className="card" aria-label="Everybody on file">
            <Funnel steps={steps} left={seat.candidates.length} open={step ? row : "left"} onOpen={setRow} />
            {step ? <RuledOut key={step.id} step={step} /> : <CandidateTable people={seat.candidates} pickedId={seat.isAsking ? null : person?.id} onPick={setPickedId} />}
          </section>
        )}
        {(seat.worker || seat.isAsking || person) && (
          <section className="card match-person" aria-label="Chosen person">
            {seat.worker ? (
              <FilledSeat worker={seat.worker} isBusy={isBusy} onRelease={release} />
            ) : seat.isAsking ? (
              <OfferQueue seat={seat} isBusy={isBusy} onAnswer={answer} onAskNext={askNext} />
            ) : (
              <PersonPanel person={person} isBest={person === seat.candidates[0]} next={seat.candidates.find((c) => c !== person)} isBusy={isBusy} onSend={() => send(person.id)} />
            )}
          </section>
        )}
      </div>
      {isCrewOpen && <Drawer title="Crew of this shift" onClose={() => setIsCrewOpen(false)}><Crew seats={crew} openSeatId={seat.id} /></Drawer>}
    </div>
  );
}
