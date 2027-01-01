import { useState } from "react";
import { Clock } from "lucide-react";
import { CardHead } from "@/components/ui";
import { count, shortHours } from "@/lib/format";
import { longDate } from "@/lib/time";
import type { ClientDayView } from "@/server/company";

type HoursToApproveProps = { days: ClientDayView["hoursToApprove"]; isBusy: boolean; error: string | null; onApprove: (date: string) => void; onNoShow: (seatId: string) => void };

/** One day at a time, the oldest first. The names and hours behind the sum open on a click. */
export function HoursToApprove({ days, isBusy, error, onApprove, onNoShow }: HoursToApproveProps) {
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const day = days.find((d) => d.date === pickedDate) ?? days[0];
  if (!day) return <section className="card hours"><CardHead icon={<Clock />} title="Hours are approved" /><p className="quiet">New hours appear here after each shift.</p></section>;

  const weekday = (date: string) => longDate(date).split(",")[0];
  return (
    <section className="card hours">
      <CardHead icon={<Clock />} title="Hours to approve" />
      {days.length > 1 && (
        <div className="segmented">
          {days.map(({ date }) => <button key={date} aria-pressed={date === day.date} onClick={() => setPickedDate(date)}>{weekday(date)}</button>)}
        </div>
      )}
      <p className="hours-sum"><strong>{shortHours(day.people.reduce((sum, p) => sum + p.minutes, 0))}</strong> {count(day.people.length, "person", "people")}</p>
      <details key={day.date}>
        <summary className="link">See each person</summary>
        <ul>
          {day.people.map((p) => <li key={p.id}><span>{p.name}<small>{p.role}, {shortHours(p.minutes)}</small></span><button className="link" disabled={isBusy} onClick={() => onNoShow(p.id)}>Did not come</button></li>)}
        </ul>
      </details>
      {error && <p className="bad" role="alert">{error}</p>}
      <button className="btn btn-primary" disabled={isBusy} onClick={() => onApprove(day.date)}>Approve {weekday(day.date)}</button>
    </section>
  );
}
