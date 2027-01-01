"use client";

import { Building2, ChartColumnStacked, ClipboardList, TriangleAlert, UserRoundCheck, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SeatsChart, SeatsLegend, type SeatDay } from "@/components/charts/SeatsChart";
import { CardHead, Figure, Figures, PageHead } from "@/components/ui";
import { count, percent } from "@/lib/format";
import { addDays, longDate, monthDay } from "@/lib/time";
import type { ClientView } from "@/server/company";

const daysOf = (client: ClientView) => client.history.flatMap((week) => week.days);

type Fill = Pick<ClientView, "id" | "name" | "ordered" | "filled">;

/** One client on one day. A client who ordered nobody that day is left out. */
const fillOn = (client: ClientView, date: string): Fill[] =>
  daysOf(client).filter((d) => d.date === date && d.seats).map(({ seats, filled }) => ({ id: client.id, name: client.name, ordered: seats, filled }));

/** The same days of every client added together. */
const addClients = (clients: ClientView[]): SeatDay[] =>
  daysOf(clients[0]).map(({ date }, i) => {
    const sameDay = clients.map((client) => daysOf(client)[i]);
    return { date, seats: sameDay.reduce((sum, d) => sum + d.seats, 0), filled: sameDay.reduce((sum, d) => sum + d.filled, 0) };
  });

/** Four weeks of seats, and who missed the most people. A day in the chart narrows the list to that day. */
export function ClientsScreen({ clients }: { clients: ClientView[] }) {
  const [day, setDay] = useState<string | null>(null);
  const ordered = clients.reduce((sum, c) => sum + c.ordered, 0);
  const filled = clients.reduce((sum, c) => sum + c.filled, 0);
  // Somebody who has not ordered yet has no share to show.
  if (!ordered) return <div className="page"><PageHead title="No closed week with orders yet" note="Clients show up here with the share of seats we filled." /></div>;
  const weeks = clients[0].history;
  const period = `${monthDay(weeks[0].weekStart)} to ${monthDay(addDays(weeks.at(-1)!.weekStart, 6))}`;
  const byShare = (a: Fill, b: Fill) => a.filled / a.ordered - b.filled / b.ordered;
  const active = clients.filter((client) => client.ordered);
  const [worst] = [...active].sort(byShare);
  const shown = (day ? clients.flatMap((client) => fillOn(client, day)) : active).toSorted(byShare);

  return (
    <div className="page">
      <PageHead title={ordered > filled ? `We left ${count(ordered - filled, "seat")} empty` : "We filled every seat"} note={period} />
      <Figures>
        <Figure icon={<ClipboardList />} name="Seats ordered" note={`by ${count(clients.length, "client")}`} value={ordered} />
        <Figure icon={<UserRoundCheck />} name="People came" note={`${percent(filled / ordered)} of the seats`} value={filled} />
        <Figure icon={<UserRoundX />} name="Left empty" note="in four weeks" value={ordered - filled} />
        <Figure icon={<TriangleAlert />} name="Filled the least" note={worst.name} value={percent(worst.filled / worst.ordered)} />
      </Figures>
      <div className="with-panel">
        <section className="card tall-chart">
          <CardHead icon={<ChartColumnStacked />} title="Seats by day"><SeatsLegend /></CardHead>
          <SeatsChart title="Seats by day" days={addClients(clients)} selected={day} onSelect={(next) => setDay(next === day ? null : next)} />
        </section>
        <section className="card">
          <CardHead icon={<Building2 />} title={day ? longDate(day) : "Filled by client"}>{day && <button className="link" onClick={() => setDay(null)}>All days</button>}</CardHead>
          <ul className="clients">
            {shown.map((client) => (
              <li key={client.id}>
                <Link href={`/clients/${client.id}`}>
                  <b>{client.name}</b><b>{percent(client.filled / client.ordered)}</b>
                  <span className="client-bar"><i style={{ width: percent(client.filled / client.ordered) }} /></span>
                  <small>{client.filled < client.ordered ? `${client.ordered - client.filled} of ${count(client.ordered, "seat")} empty` : `All ${count(client.ordered, "seat")} filled`}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
