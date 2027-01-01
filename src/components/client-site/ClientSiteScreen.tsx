"use client";

import { CalendarClock, Clock, UserRoundCheck, UserRoundPlus, UsersRound } from "lucide-react";
import { useState } from "react";
import { callApi, useAction } from "@/components/api";
import { RoleIcon } from "@/components/RoleIcon";
import { Seat } from "@/components/seat/Seat";
import { CardHead, Figure, Figures, PageHead } from "@/components/ui";
import { count, plainRange, shortHours } from "@/lib/format";
import { longDate } from "@/lib/time";
import type { ClientDayView } from "@/server/company";
import { HoursToApprove } from "./HoursToApprove";

/** The supervisor's page: the names to expect tomorrow, shift by shift, and the worked hours that wait for a yes. */
export function ClientSiteScreen({ first }: { first: ClientDayView }) {
  const [view, setView] = useState(first);
  const { run, isBusy, error } = useAction();
  const places = view.shifts.flatMap((s) => s.people);
  const booked = places.filter(Boolean).length;
  const minutes = view.hoursToApprove.flatMap((day) => day.people).reduce((sum, p) => sum + p.minutes, 0);
  const send = (path: string, body: object) =>
    run(async () => {
      await callApi(path, "POST", body);
      setView(await callApi<ClientDayView>("/api/client"));
    });

  return (
    <div className="page site">
      <PageHead title={`${count(booked, "person comes", "people come")} tomorrow`} note={`${view.site}, ${longDate(view.date)}`} />
      <Figures>
        <Figure icon={<CalendarClock />} name="Shifts" note="tomorrow" value={view.shifts.length} />
        <Figure icon={<UserRoundCheck />} name="People come" note={`for ${count(places.length, "place")}`} value={booked} />
        <Figure icon={<UserRoundPlus />} name="Still open" note={booked < places.length ? "We are asking people" : "Everybody is found"} value={places.length - booked} />
        <Figure icon={<Clock />} name="Hours to approve" note={`from ${count(view.hoursToApprove.length, "day")}`} value={shortHours(minutes)} />
      </Figures>
      <div className="with-panel">
        <section className="card">
          <CardHead icon={<UsersRound />} title="Who comes" />
          <div className="rosters">
            {view.shifts.map((shift) => (
              <section className="tile roster" key={shift.id} data-short={shift.people.some((name) => !name) || undefined}>
                <h3><RoleIcon role={shift.roleId} />{shift.role}<span>{plainRange(shift.startsAt, shift.endsAt)}</span></h3>
                <ul>
                  {shift.people.map((name, i) => <li key={i} className="seats"><Seat worker={name} state="open" /><span>{name ?? "Still open"}</span></li>)}
                </ul>
              </section>
            ))}
          </div>
        </section>
        <HoursToApprove days={view.hoursToApprove} isBusy={isBusy} error={error} onApprove={(date) => send("/api/client/hours", { date })} onNoShow={(seatId) => send("/api/client/no-show", { seatId })} />
      </div>
    </div>
  );
}
