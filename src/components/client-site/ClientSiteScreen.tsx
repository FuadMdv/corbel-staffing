"use client";

import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { RoleIcon } from "@/components/RoleIcon";
import { PageHead } from "@/components/ui";
import { count, plainRange } from "@/lib/format";
import { longDate } from "@/lib/time";
import type { ClientDayView } from "@/server/company";
import { HoursToApprove } from "./HoursToApprove";

/** The supervisor's page: the names to expect tomorrow, shift by shift, and the worked hours that wait for a yes. */
export function ClientSiteScreen({ first }: { first: ClientDayView }) {
  const [view, setView] = useState(first);
  const { run, isBusy, error } = useAction();
  const booked = view.shifts.flatMap((s) => s.people).filter(Boolean).length;
  const approve = (date: string) =>
    run(async () => {
      await callApi("/api/client/hours", "POST", { date });
      setView(await callApi<ClientDayView>("/api/client"));
    });

  return (
    <div className="page site">
      <PageHead title={`${count(booked, "person comes", "people come")} tomorrow`} note={`${view.site}, ${longDate(view.date)}`} />
      <div className="site-columns">
        <div className="card">
          {view.shifts.map((shift) => (
            <section className="roster" key={shift.id}>
              <h2><RoleIcon role={shift.roleId} /><span>{shift.role}<small>{plainRange(shift.startsAt, shift.endsAt)}</small></span></h2>
              <ul>
                {shift.people.map((name, i) => <li key={i} className={name ? undefined : "accent"}>{name ?? "Still open"}</li>)}
              </ul>
            </section>
          ))}
        </div>
        <HoursToApprove days={view.hoursToApprove} isBusy={isBusy} error={error} onApprove={approve} />
      </div>
    </div>
  );
}
