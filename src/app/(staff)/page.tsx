import { TomorrowScreen } from "@/components/tomorrow/TomorrowScreen";
import { getStore } from "@/data/store";
import { boardView, readDay, seatView } from "@/server/board";
import { loadSchedule } from "@/server/schedule";
import { requirePerson, STAFF } from "@/server/session";

export default async function TomorrowPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const person = await requirePerson(STAFF);
  const { day } = await searchParams;
  const schedule = await loadSchedule(getStore());
  const board = boardView(schedule, readDay(day), person.role);
  const seat = board.firstOpenSeatId ? seatView(schedule, board.firstOpenSeatId) : null;
  // A new day starts with a fresh selection.
  return <TomorrowScreen key={board.date} firstBoard={board} firstSeat={seat} />;
}
