"use client";

import { ArrowLeft, ChartColumnStacked, CircleDollarSign } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { SeatsChart, SeatsLegend } from "@/components/charts/SeatsChart";
import { RoleIcon } from "@/components/RoleIcon";
import { CardHead, PageHead } from "@/components/ui";
import { count, money } from "@/lib/format";
import type { ClientView } from "@/server/company";
import { DoNotReturnList } from "./DoNotReturnList";

type ClientScreenProps = { client: ClientView; workers: { id: string; name: string }[] };

/** One client: when people were missing, what was agreed, and whom they do not want back. */
export function ClientScreen({ client, workers }: ClientScreenProps) {
  const [day, setDay] = useState<string | null>(null);
  return (
    <div className="page stack">
      <PageHead title={client.name} note={`${client.contact.name}, ${client.contact.email}`}>
        <Link className="btn" href="/clients"><ArrowLeft /> All clients</Link>
      </PageHead>
      <section className="card">
        <CardHead icon={<ChartColumnStacked />} title={`${client.filled} of ${count(client.ordered, "seat")} filled in four weeks`}><SeatsLegend /></CardHead>
        <SeatsChart title="Seats by day" days={client.history.flatMap((week) => week.days)} selected={day} onSelect={setDay} />
      </section>
      <div className="client-terms">
        <section className="card">
          <CardHead icon={<CircleDollarSign />} title="Rates per hour" />
          <table>
            <thead>
              <tr><th>Work</th><th>Client pays</th><th>Pay</th><th>Taxes, insurance</th><th>Margin</th></tr>
            </thead>
            <tbody>
              {client.rates.map((rate) => (
                <tr key={rate.role}><td><RoleIcon role={rate.roleId} />{rate.role}</td><td>{money(rate.bill)}</td><td>{money(rate.pay)}</td><td>{money(rate.burden)}</td><td>{money(rate.margin)}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="quiet">{client.paysOvertime ? "Pays time and a half over 40 hours." : "Does not pay overtime, so nobody is sent over 40 hours."}</p>
        </section>
        <DoNotReturnList client={client} workers={workers} />
      </div>
    </div>
  );
}
