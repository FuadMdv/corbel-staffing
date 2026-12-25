"use client";

import { ChartNoAxesColumn, Search, UsersRound } from "lucide-react";
import { useState } from "react";
import { CardHead, PageHead } from "@/components/ui";
import { count, shortHours } from "@/lib/format";
import { WEEK_LIMIT } from "@/lib/hours";
import { HOUR, monthDay } from "@/lib/time";
import type { WorkerRow, WorkersView } from "@/server/company";
import { HoursLeft } from "./HoursLeft";
import { WorkerDrawer } from "./WorkerDrawer";

const ONE_SHIFT = 8 * HOUR;
const hoursLeft = (person: WorkerRow) => Math.max(0, WEEK_LIMIT - person.weekMinutes);
const shiftsLeft = (person: WorkerRow) => Math.floor(hoursLeft(person) / ONE_SHIFT);
const canWorkMore = (person: WorkerRow) => shiftsLeft(person) > 0;

const FILTERS = {
  free: { label: "Has hours", keeps: canWorkMore },
  forklift: { label: "Forklift", keeps: (p: WorkerRow) => p.cards.some((c) => c.id === "forklift" && c.state !== "expired") },
  renew: { label: "Renew cards", keeps: (p: WorkerRow) => p.cards.some((c) => c.state !== "valid") },
  all: { label: "All", keeps: () => true },
};
type Filter = keyof typeof FILTERS;

/** Who still has hours this week: everybody by the shifts they have left, and their names below. */
export function WorkersScreen({ view }: { view: WorkersView }) {
  const [filter, setFilter] = useState<Filter>("free");
  const [column, setColumn] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  const search = query.trim().toLowerCase();
  // A name is looked up among everybody, whichever group is open.
  const people = view.people
    .filter((p) => {
      if (search) return p.name.toLowerCase().includes(search);
      return column === null ? FILTERS[filter].keeps(p) : shiftsLeft(p) === column;
    })
    .sort((a, b) => hoursLeft(b) - hoursLeft(a));
  const open = view.people.find((p) => p.id === openId);

  return (
    <div className="page stack">
      <PageHead title={`${count(view.people.filter(canWorkMore).length, "person", "people")} can work more this week`}>
        <label className="search"><Search /><input aria-label="Find a person" placeholder="Find a person" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      </PageHead>

      <section className="card">
        <CardHead icon={<ChartNoAxesColumn />} title="Shifts people can still take" />
        <HoursLeft shiftsLeft={view.people.map(shiftsLeft)} selected={column} onSelect={(left) => { setColumn(left); setQuery(""); }} />
      </section>

      <section className="card">
        <CardHead icon={<UsersRound />} title={count(people.length, "person", "people")}>
        <div className="segmented">
          {(Object.keys(FILTERS) as Filter[]).map((id) => (
            <button key={id} aria-pressed={!search && column === null && filter === id} onClick={() => { setFilter(id); setColumn(null); setQuery(""); }}>{FILTERS[id].label}</button>
          ))}
        </div>
        </CardHead>
        <ul className="worker-names">
          {people.map((person) => (
            <li key={person.id}>
              <button onClick={() => setOpenId(person.id)}>
                <span>{person.name}<CardDue cards={person.cards} /></span>
                <span className="quiet">{hoursLeft(person) ? `${shortHours(hoursLeft(person))} left` : "Full"}</span>
              </button>
            </li>
          ))}
        </ul>
        {!people.length && <p className="quiet">Nobody by that name. Check the spelling or pick a group.</p>}
      </section>
      {open && <WorkerDrawer person={open} onClose={() => setOpenId(null)} />}
    </div>
  );
}

/** Only a card that needs attention is named. */
function CardDue({ cards }: { cards: WorkerRow["cards"] }) {
  const due = cards.find((c) => c.state !== "valid");
  if (!due) return null;
  return <small className={due.state === "expired" ? "bad" : undefined}>{`${due.name} ends ${monthDay(due.expires)}`}</small>;
}
