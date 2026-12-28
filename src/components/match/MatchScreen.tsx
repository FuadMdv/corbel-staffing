"use client";

import { CircleDollarSign, UserRoundCheck, UserRoundX, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FilledSeat } from "@/components/seat/FilledSeat";
import { OfferQueue } from "@/components/seat/OfferQueue";
import { useSeatActions } from "@/components/seat/useSeatActions";
import { CardHead, Figure, Figures, PageHead } from "@/components/ui";
import { count, money, plainRange } from "@/lib/format";
import { sieve } from "@/lib/sieve";
import { longDate, shortDate } from "@/lib/time";
import type { MatchView } from "@/server/board";
import { CandidateCards } from "./CandidateCards";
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
  const { isBusy, error, send, answer, askNext, release } = useSeatActions(seat.id, () => router.refresh());

  useEffect(() => {
    if (!seat.isAsking) return;
    const timer = setInterval(() => router.refresh(), REFRESH_WHILE_ASKING);
    return () => clearInterval(timer);
  }, [seat.isAsking, router]);

  const steps = sieve(seat.excluded);
  const step = steps.find((s) => s.id === row);
  const [strictest] = [...steps].sort((a, b) => b.people.length - a.people.length);
  const person = seat.candidates.find((c) => c.id === pickedId) ?? seat.candidates[0];
  const isListed = openShifts.some((s) => s.id === seat.shiftId);

  return (
    <div className="page match">
      <PageHead title={titleFor(view)} note={`${seat.site}, ${seat.role.toLowerCase()}. ${longDate(seat.startsAt)}, ${plainRange(seat.startsAt, seat.endsAt)}`}>
        <select className="shift-picker" aria-label="Shift" value={seat.shiftId} onChange={(e) => router.push(`/match?seat=${openShifts.find((s) => s.id === e.target.value)?.seatId}`)}>
          {!isListed && <option value={seat.shiftId}>{`${seat.site}, ${seat.role.toLowerCase()}, full`}</option>}
          {openShifts.map((s) => <option key={s.id} value={s.id}>{`${shortDate(s.startsAt).split(",")[0]}, ${s.role.toLowerCase()}, ${s.site}, ${s.empty} empty`}</option>)}
        </select>
      </PageHead>
      {error && <p className="bad" role="alert">{error}</p>}

      {!seat.worker && (
        <Figures>
          <Figure icon={<UsersRound />} name="On file" note="in this branch" value={seat.excluded.length + seat.candidates.length} />
          <Figure icon={<UserRoundX />} name="Cannot come" note={strictest ? `${strictest.people.length} ${strictest.label.toLowerCase()}` : "Nobody is ruled out"} value={seat.excluded.length} onOpen={strictest && (() => setRow(strictest.id))} isOpen={!!step} />
          <Figure icon={<UserRoundCheck />} name="Can come" note="passed every rule" value={seat.candidates.length} onOpen={() => setRow("left")} isOpen={!step} />
          {person && <Figure icon={<CircleDollarSign />} name="We keep" note={`with ${person.name.split(" ")[0]}`} value={money(person.margin.margin)} />}
        </Figures>
      )}
      <div className="with-panel match-columns">
        <section className="card" aria-label={seat.worker ? "Crew of this shift" : "Everybody on file"}>
          {seat.worker ? (
            <><CardHead icon={<UsersRound />} title="On this shift" /><Crew seats={crew} openSeatId={seat.id} /></>
          ) : step ? (
            <><CardHead icon={<UserRoundX />} title="Which rule stopped them" /><Funnel steps={steps} open={step.id} onOpen={setRow} /><RuledOut key={step.id} step={step} /></>
          ) : (
            <><CardHead icon={<UserRoundCheck />} title="People who can come"><Crew seats={crew} openSeatId={seat.id} isSmall /></CardHead><CandidateCards people={seat.candidates} pickedId={seat.isAsking ? null : person?.id} onPick={setPickedId} /></>
          )}
        </section>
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
    </div>
  );
}
