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
  // A new day or another person starts afresh, so nobody keeps the figures of the role before.
  return <TomorrowScreen key={`${board.date} ${person.id}`} firstBoard={board} firstSeat={seat} />;
}
