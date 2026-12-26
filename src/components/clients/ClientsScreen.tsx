"use client";

import { ChartColumnStacked } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SeatsChart, SeatsLegend, type SeatDay } from "@/components/charts/SeatsChart";
import { ClientPhoto } from "@/components/ClientPhoto";
import { CardHead, PageHead } from "@/components/ui";
import { count, percent } from "@/lib/format";
import { addDays, monthDay } from "@/lib/time";
import type { ClientView } from "@/server/company";

const daysOf = (client: ClientView) => client.history.flatMap((week) => week.days);

/** The same days of every client added together. */
const addClients = (clients: ClientView[]): SeatDay[] =>
  daysOf(clients[0]).map(({ date }, i) => {
    const sameDay = clients.map((client) => daysOf(client)[i]);
    return { date, seats: sameDay.reduce((sum, d) => sum + d.seats, 0), filled: sameDay.reduce((sum, d) => sum + d.filled, 0) };
  });

/** The clients, the one who missed the most people first, and four weeks of seats over all of them. */
export function ClientsScreen({ clients }: { clients: ClientView[] }) {
  const [day, setDay] = useState<string | null>(null);
  const worstFirst = [...clients].sort((a, b) => a.filled / a.ordered - b.filled / b.ordered);
  const empty = clients.reduce((sum, c) => sum + c.ordered - c.filled, 0);
  const weeks = clients[0].history;
  const period = `${monthDay(weeks[0].weekStart)} to ${monthDay(addDays(weeks.at(-1)!.weekStart, 6))}`;

  return (
    <div className="page stack">
      <PageHead title={empty ? `We left ${count(empty, "seat")} empty` : "We filled every seat"} note={period} />
      <ul className="clients">
        {worstFirst.map((client) => (
          <li key={client.id}>
            <Link className="card client" href={`/clients/${client.id}`}>
              <ClientPhoto clientId={client.id} width={380} height={170} />
              <h2>{client.name}</h2>
              <p><strong>{percent(client.filled / client.ordered)}</strong> filled<span className="bad">{count(client.ordered - client.filled, "seat")} empty</span></p>
            </Link>
          </li>
        ))}
      </ul>
      <section className="card">
        <CardHead icon={<ChartColumnStacked />} title="Seats by day"><SeatsLegend /></CardHead>
        <SeatsChart title="Seats by day" days={addClients(clients)} selected={day} onSelect={setDay} />
      </section>
    </div>
  );
}
