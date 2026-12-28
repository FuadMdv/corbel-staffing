"use client";

import { CalendarPlus, Forklift, IdCard, Search, UsersRound } from "lucide-react";
import { useState } from "react";
import { Figure, Figures, PageHead } from "@/components/ui";
import { count, shortHours } from "@/lib/format";
import { WEEK_LIMIT } from "@/lib/hours";
import { HOUR } from "@/lib/time";
import type { WorkerRow, WorkersView } from "@/server/company";
import { WeekBoard } from "./WeekBoard";
import { WorkerDrawer } from "./WorkerDrawer";

const FIRST_PEOPLE = 8;
const ONE_SHIFT = 8 * HOUR;
const hoursLeft = (person: WorkerRow) => Math.max(0, WEEK_LIMIT - person.weekMinutes);
const shiftsLeft = (person: WorkerRow) => Math.floor(hoursLeft(person) / ONE_SHIFT);
const canWorkMore = (person: WorkerRow) => shiftsLeft(person) > 0;

const FILTERS = {
  free: { label: "Can work more", note: "8 h or more left", Icon: CalendarPlus, keeps: canWorkMore },
  forklift: { label: "Drive a forklift", note: "with a valid card", Icon: Forklift, keeps: (p: WorkerRow) => p.cards.some((c) => c.id === "forklift" && c.state !== "expired") },
  renew: { label: "Renew a card", note: "ended or ends soon", Icon: IdCard, keeps: (p: WorkerRow) => p.cards.some((c) => c.state !== "valid") },
  all: { label: "Everybody", note: "on file", Icon: UsersRound, keeps: () => true },
};
type Filter = keyof typeof FILTERS;

/** Who still has hours this week, and where everybody works on each day. */
export function WorkersScreen({ view }: { view: WorkersView }) {
  const [filter, setFilter] = useState<Filter>("free");
  const [isFreeFirst, setIsFreeFirst] = useState(false);
  const [showsAll, setShowsAll] = useState(false);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const search = query.trim().toLowerCase();
  // A name is looked up among everybody, whichever group is open.
  const people = view.people
    .filter((p) => (search ? p.name.toLowerCase().includes(search) : FILTERS[filter].keeps(p)))
    .sort((a, b) => (isFreeFirst ? hoursLeft(b) - hoursLeft(a) : hoursLeft(a) - hoursLeft(b)));
  const open = view.people.find((p) => p.id === openId);

  return (
    <div className="page stack">
      <PageHead title={`${count(view.people.filter(canWorkMore).length, "person", "people")} can work more this week`}>
        <label className="search"><Search /><input aria-label="Find a person" placeholder="Find a person" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      </PageHead>

      <Figures label="Groups of people">
        {(Object.keys(FILTERS) as Filter[]).map((id) => {
          const { label, note, Icon, keeps } = FILTERS[id];
          return <Figure key={id} icon={<Icon />} name={label} note={note} value={view.people.filter(keeps).length} onOpen={() => { setFilter(id); setQuery(""); setShowsAll(false); }} isOpen={!search && filter === id} />;
        })}
      </Figures>
      <section className="card">
        {people.length > 0 && <WeekBoard people={showsAll ? people : people.slice(0, FIRST_PEOPLE)} weekStart={view.weekStart} hoursLeft={(p) => (hoursLeft(p) ? shortHours(hoursLeft(p)) : "Full")} isFreeFirst={isFreeFirst} onTurn={() => setIsFreeFirst(!isFreeFirst)} onOpen={setOpenId} />}
        {!showsAll && people.length > FIRST_PEOPLE && <button className="link workers-more" onClick={() => setShowsAll(true)}>{`Show all ${people.length}`}</button>}
        {!people.length && <p className="quiet">Nobody by that name. Check the spelling or pick a group.</p>}
      </section>
      {open && <WorkerDrawer person={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}
