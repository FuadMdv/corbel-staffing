"use client";

import { Building2, ChartColumnStacked, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { FillBar } from "@/components/charts/FillBar";
import { SeatsChart, SeatsLegend, type SeatDay } from "@/components/charts/SeatsChart";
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

/** Four weeks of seats over all clients, and the clients below, the one who missed the most people first. */
export function ClientsScreen({ clients }: { clients: ClientView[] }) {
  const [day, setDay] = useState<string | null>(null);
  const worstFirst = [...clients].sort((a, b) => a.filled / a.ordered - b.filled / b.ordered);
  const empty = clients.reduce((sum, c) => sum + c.ordered - c.filled, 0);
  const weeks = clients[0].history;
  const period = `${monthDay(weeks[0].weekStart)} to ${monthDay(addDays(weeks.at(-1)!.weekStart, 6))}`;

  return (
    <div className="page stack">
      <PageHead title={empty ? `We left ${count(empty, "seat")} empty` : "We filled every seat"} note={period} />
      <section className="card">
        <CardHead icon={<ChartColumnStacked />} title="Seats by day"><SeatsLegend /></CardHead>
        <SeatsChart title="Seats by day" days={addClients(clients)} selected={day} onSelect={setDay} />
      </section>
      <section className="card client-table">
        <CardHead icon={<Building2 />} title="Clients" />
        <table>
          <thead>
            <tr><th>Client</th><th>Seats filled</th><th className="num">Share</th><th className="num">Left empty</th><th aria-label="Open" /></tr>
          </thead>
          <tbody>
            {worstFirst.map((client) => (
              <tr key={client.id}>
                <td><Link href={`/clients/${client.id}`}>{client.name}</Link></td>
                <td><FillBar filled={client.filled} seats={client.ordered} /></td>
                <td className="num">{percent(client.filled / client.ordered)}</td>
                <td className="num">{client.ordered - client.filled}</td>
                <td><ChevronRight /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
