"use client";

import { ChartColumnStacked } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { callApi } from "@/components/api";
import { SeatsChart, SeatsLegend } from "@/components/charts/SeatsChart";
import { CardHead, PageHead } from "@/components/ui";
import { seatToFill } from "@/lib/coverage";
import { count } from "@/lib/format";
import { longDate, shortDate } from "@/lib/time";
import type { BoardShift, BoardView, SeatView } from "@/server/board";
import { DayFigures } from "./DayFigures";
import { SeatCard } from "./SeatCard";
import { ShiftTable } from "./ShiftTable";

const REFRESH_WHILE_ASKING = 30_000;

function titleFor({ figures, isTomorrow, date }: BoardView) {
  const day = isTomorrow ? "tomorrow" : `on ${longDate(date).split(",")[0]}`;
  return figures.open ? `${count(figures.open, "seat is", "seats are")} empty ${day}` : `Every seat is filled ${day}`;
}

/** The day at a glance: three figures, the shifts to fill with the best person for the chosen one, and two weeks of seats. */
export function TomorrowScreen({ firstBoard, firstSeat }: { firstBoard: BoardView; firstSeat: SeatView | null }) {
  const router = useRouter();
  const [board, setBoard] = useState(firstBoard);
  const [seatId, setSeatId] = useState(firstSeat?.id ?? null);
  const [seat, setSeat] = useState(firstSeat);
  const [chartDay, setChartDay] = useState(firstBoard.date);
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
    // Where the card stands under the table, it would open out of sight.
    if (window.matchMedia("(max-width: 1199px)").matches) card.current?.scrollIntoView({ behavior: "smooth" });
  };
  const openShift = (shift: BoardShift) => openSeat((seatToFill([shift]) ?? shift.seats[0]).id);
  // A coming day opens its shifts. A past one only shows its numbers.
  const openChartDay = (day: string) => (board.days.includes(day) ? router.push(`/?day=${day}`) : setChartDay(day));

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
      <PageHead title={titleFor(board)} note={longDate(board.date)}>
        <div className="segmented">
          {board.days.map((day) => (
            <Link key={day} href={`/?day=${day}`} aria-current={day === board.date ? "page" : undefined}>{shortDate(day)}</Link>
          ))}
        </div>
      </PageHead>
      {loadError && <p className="bad" role="alert">{loadError}</p>}

      <div className="day">
        <DayFigures {...board} />
        <ShiftTable shifts={board.shifts} openShiftId={shiftOf(seatId)?.id ?? null} onOpen={openShift} />
        <section className="card">
          <CardHead icon={<ChartColumnStacked />} title="Seats by day"><SeatsLegend /></CardHead>
          <SeatsChart title="Seats by day" days={board.history} selected={chartDay} onSelect={openChartDay} />
        </section>
        <div className="seat-place" ref={card} aria-busy={seat?.id !== (seatId ?? undefined)}>
          {seat && shownShift && <SeatCard key={seat.id} shift={shownShift} seat={seat} isOutdated={seat.id !== seatId} onOpenSeat={openSeat} onChanged={() => load(seat.id, true)} />}
        </div>
      </div>
    </div>
  );
}
