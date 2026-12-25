"use client";

import { Download } from "lucide-react";
import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { PageHead } from "@/components/ui";
import { percent } from "@/lib/format";
import { addDays, monthDay } from "@/lib/time";
import type { MarginView } from "@/server/company";
import { ClientShares } from "./ClientShares";
import { Receipt } from "./Receipt";
import { WeekChart } from "./WeekChart";

/** What was left of a week's billing: each client against the goal, and the arithmetic behind the figure. */
export function MarginScreen({ first }: { first: MarginView }) {
  const [view, setView] = useState(first);
  const [clientId, setClientId] = useState<string | null>(null);
  const { run, error } = useAction();
  const { total, target, weekStart } = view;
  const client = view.clients.find((c) => c.id === clientId);
  const choose = (week: string) => run(async () => setView(await callApi<MarginView>(`/api/margin?week=${week}`)));

  return (
    <div className="page stack">
      <PageHead title={`We kept ${percent(total.share)} of what we billed`} note={`${monthDay(weekStart)} to ${monthDay(addDays(weekStart, 6))}`}>
        <a className="btn" href={`/api/payroll?week=${weekStart}`} download><Download />Hours for payroll</a>
      </PageHead>
      {error && <p className="bad" role="alert">{error}</p>}
      <div className="margin-columns">
        <ClientShares clients={view.clients} target={target} openId={client?.id ?? null} onOpen={(id) => setClientId(id === clientId ? null : id)} />
        <Receipt name={client?.name ?? "All clients"} sum={client ?? total} />
      </div>
      <WeekChart weeks={view.weeks} selected={weekStart} onChoose={choose} />
    </div>
  );
}
