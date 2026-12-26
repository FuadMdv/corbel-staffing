"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { callApi } from "@/components/api";
import { PageHead } from "@/components/ui";
import { seatToFill } from "@/lib/coverage";
import { count, dollars } from "@/lib/format";
import { longDate, shortDate } from "@/lib/time";
import type { BoardShift, BoardView, SeatView } from "@/server/board";
import { DayPlan } from "./DayPlan";
import { SeatCard } from "./SeatCard";

const REFRESH_WHILE_ASKING = 30_000;

function titleFor({ figures, isTomorrow, date }: BoardView) {
  const day = isTomorrow ? "tomorrow" : `on ${longDate(date).split(",")[0]}`;
  return figures.open ? `${count(figures.open, "seat is", "seats are")} empty ${day}` : `Every seat is filled ${day}`;
}

/** The manager also hears what the day brings in. */
function noteFor({ figures: { seats, filled }, margin, date }: BoardView) {
  return `${longDate(date)}. ${filled} of ${seats} seats are filled${margin ? `, and we keep ${dollars(margin.amount)}` : ""}.`;
}

/** The plan of one day, and the best person for the chosen seat. */
export function TomorrowScreen({ firstBoard, firstSeat }: { firstBoard: BoardView; firstSeat: SeatView | null }) {
  const [board, setBoard] = useState(firstBoard);
  const [seatId, setSeatId] = useState(firstSeat?.id ?? null);
  const [seat, setSeat] = useState(firstSeat);
  const card = useRef<HTMLDivElement>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Answers can come back out of order when shifts are picked quickly. Only the last question counts.
  const lastRequest = useRef(0);
  const load = useCallback(
    async (nextSeatId: string | null, withBoard: boolean) => {
      const request = ++lastRequest.current;
      try {
        const [nextBoard, nextSeat] = await Promise.all([
          withBoard ? callApi<BoardView>(`/api/board?day=${firstBoard.date}`) : null,
          nextSeatId ? callApi<SeatView>(`/api/seats/${nextSeatId}`) : null,
        ]);
        if (request !== lastRequest.current) return;
        if (nextBoard) setBoard(nextBoard);
        setSeat(nextSeat);
        setLoadError(null);
      } catch (error) {
        if (request === lastRequest.current) setLoadError(error instanceof Error ? error.message : "Could not load the schedule");
      }
    },
    [firstBoard.date],
  );
  const openSeat = (nextSeatId: string) => {
    setSeatId(nextSeatId);
    void load(nextSeatId, false);
    // Where the card stands under the plan, it would open out of sight.
    if (window.matchMedia("(max-width: 1199px)").matches) card.current?.scrollIntoView({ behavior: "smooth" });
  };
  const openShift = (shift: BoardShift) => openSeat((seatToFill([shift]) ?? shift.seats[0]).id);

  // Texts go out while the page is open, so running offers are looked at again from time to time.
  const isAsking = board.figures.asked > 0;
  useEffect(() => {
    if (!isAsking) return;
    const timer = setInterval(() => void load(seatId, true), REFRESH_WHILE_ASKING);
    return () => clearInterval(timer);
  }, [isAsking, seatId, load]);

  const shiftOf = (id: string | null) => board.shifts.find((shift) => shift.seats.some((s) => s.id === id));
  const shownShift = seat && shiftOf(seat.id);

  return (
    <div className="page">
      <PageHead title={titleFor(board)} note={noteFor(board)}>
        <div className="segmented">
          {board.days.map((day) => (
            <Link key={day} href={`/?day=${day}`} aria-current={day === board.date ? "page" : undefined}>{shortDate(day)}</Link>
          ))}
        </div>
      </PageHead>
      {loadError && <p className="bad" role="alert">{loadError}</p>}

      <div className="day">
        <DayPlan shifts={board.shifts} openShiftId={shiftOf(seatId)?.id ?? null} onOpen={openShift} />
        <div className="seat-place" ref={card} aria-busy={seat?.id !== (seatId ?? undefined)}>
          {seat && shownShift && <SeatCard key={seat.id} shift={shownShift} seat={seat} isOutdated={seat.id !== seatId} onOpenSeat={openSeat} onChanged={() => load(seat.id, true)} />}
        </div>
      </div>
    </div>
  );
}
