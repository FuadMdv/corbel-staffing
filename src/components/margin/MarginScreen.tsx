"use client";

import { CircleDollarSign, Download, Landmark, ReceiptText, UsersRound } from "lucide-react";
import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { Figure, Figures, PageHead } from "@/components/ui";
import { dollars, percent } from "@/lib/format";
import { addDays, monthDay } from "@/lib/time";
import type { MarginView } from "@/server/company";
import { ClientShares } from "./ClientShares";
import { WeekChart } from "./WeekChart";

/** What was left of a week's billing: each client against the goal, and the arithmetic behind the figure. */
export function MarginScreen({ first }: { first: MarginView }) {
  const [view, setView] = useState(first);
  const [clientId, setClientId] = useState<string | null>(null);
  const { run, error } = useAction();
  const { total, target, weekStart } = view;
  const client = view.clients.find((c) => c.id === clientId);
  const sum = client ?? total;
  const choose = (week: string) => run(async () => setView(await callApi<MarginView>(`/api/margin?week=${week}`)));

  return (
    <div className="page">
      <PageHead title={`We kept ${percent(total.share)} of what we billed`} note={`${monthDay(weekStart)} to ${monthDay(addDays(weekStart, 6))}`}>
        <a className="btn" href={`/api/payroll?week=${weekStart}`} download><Download />Hours for payroll</a>
      </PageHead>
      {error && <p className="bad" role="alert">{error}</p>}
      <div aria-live="polite">
        <Figures>
          <Figure icon={<ReceiptText />} name="Billed" note={client?.name ?? "All clients"} value={dollars(sum.bill)} />
          <Figure icon={<UsersRound />} name="Paid to people" note={sum.overtimePremium > 0 ? `${dollars(sum.overtimePremium)} is overtime` : "No overtime"} value={`−${dollars(sum.pay + sum.overtimePremium)}`} />
          <Figure icon={<Landmark />} name="Taxes" note="and insurance" value={`−${dollars(sum.burden)}`} />
          <Figure icon={<CircleDollarSign />} name="We kept" note={`${percent(sum.share)} of the bill`} value={dollars(sum.margin)} />
        </Figures>
      </div>
      <div className="with-panel">
        <ClientShares clients={view.clients} target={target} openId={client?.id ?? null} onOpen={(id) => setClientId(id === clientId ? null : id)} />
        <WeekChart weeks={view.weeks} selected={weekStart} onChoose={choose} />
      </div>
    </div>
  );
}
