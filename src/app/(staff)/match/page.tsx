import { MatchScreen } from "@/components/match/MatchScreen";
import { PageHead } from "@/components/ui";
import { getStore } from "@/data/store";
import { matchView } from "@/server/board";
import { loadSchedule } from "@/server/schedule";
import { requirePerson, STAFF } from "@/server/session";

export default async function MatchPage({ searchParams }: { searchParams: Promise<{ seat?: string }> }) {
  await requirePerson(STAFF);
  const view = matchView(await loadSchedule(getStore()), (await searchParams).seat ?? null);
  if (!view) return <div className="page"><PageHead title="No shifts ahead" note="Confirm an order first, then its seats appear here." /></div>;
  // Another seat starts with a fresh selection.
  return <MatchScreen key={view.seat.id} view={view} />;
}
