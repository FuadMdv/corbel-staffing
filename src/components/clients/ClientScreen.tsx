"use client";

import { ArrowLeft, ChartColumnStacked, CircleDollarSign, Clock, UserRoundCheck, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SeatsChart, SeatsLegend } from "@/components/charts/SeatsChart";
import { CardHead, Figure, Figures, PageHead } from "@/components/ui";
import { money, percent } from "@/lib/format";
import type { ClientView } from "@/server/company";
import { DoNotReturnList } from "./DoNotReturnList";
import { HourSplit } from "./HourSplit";

type ClientScreenProps = { client: ClientView; workers: { id: string; name: string }[] };

/** One client: when people were missing, what was agreed, and whom they do not want back. */
export function ClientScreen({ client, workers }: ClientScreenProps) {
  const [day, setDay] = useState<string | null>(null);
  const work = client.rates.at(0);
  return (
    <div className="page">
      <PageHead title={client.name} note={`${client.contact.name}, ${client.contact.email}`}>
        <Link className="btn" href="/clients"><ArrowLeft /> All clients</Link>
      </PageHead>
      <Figures>
        <Figure icon={<UserRoundCheck />} name="Seats filled" note={`of ${client.ordered} in four weeks`} value={client.filled} />
        <Figure icon={<UserRoundX />} name="Left empty" note={`${percent(client.ordered ? 1 - client.filled / client.ordered : 0)} of the seats`} value={client.ordered - client.filled} />
        {work && <Figure icon={<Clock />} name="An hour costs" note={`for a ${work.role.toLowerCase()}`} value={money(work.bill)} />}
        {work && <Figure icon={<CircleDollarSign />} name="We keep" note="of that hour" value={money(work.margin)} />}
      </Figures>
      <div className="with-panel">
        <div className="stack">
          <section className="card">
            <CardHead icon={<ChartColumnStacked />} title="Seats by day"><SeatsLegend /></CardHead>
            <SeatsChart title="Seats by day" days={client.history.flatMap((week) => week.days)} selected={day} onSelect={setDay} />
          </section>
          <section className="card">
            <CardHead icon={<CircleDollarSign />} title="What an hour costs the client"><small>{client.paysOvertime ? "Pays time and a half over 40 hours" : "Pays no overtime, so nobody works over 40 hours"}</small></CardHead>
            <HourSplit rates={client.rates} />
          </section>
        </div>
        <DoNotReturnList client={client} workers={workers} />
      </div>
    </div>
  );
}
