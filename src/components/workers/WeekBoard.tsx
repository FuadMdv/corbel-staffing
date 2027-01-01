import { ArrowDown, ArrowUp } from "lucide-react";
import { Avatar } from "@/components/ui";
import { today } from "@/lib/clock";
import { clockText, dateOf, addDays, longDate, monthDay } from "@/lib/time";
import type { WorkerRow } from "@/server/company";

type WeekBoardProps = { people: WorkerRow[]; weekStart: string; hoursLeft: (person: WorkerRow) => string; isFreeFirst: boolean; onTurn: () => void; onOpen: (id: string) => void };

const clientOf = (site: string) => site.split(/[ ,]/)[0];
const startText = (time: string) => clockText(time).replace(":00", "");

/** Who is where this week. An empty day is a day this person can still take. */
export function WeekBoard({ people, weekStart, hoursLeft, isFreeFirst, onTurn, onOpen }: WeekBoardProps) {
  const days = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i));
  return (
    <table className="week">
      <thead>
        <tr>
          <th>Person</th>
          {days.map((day) => <th key={day} data-today={day === today() || undefined}>{longDate(day).slice(0, 3)}<small>{monthDay(day)}</small></th>)}
          <th className="num" aria-sort={isFreeFirst ? "descending" : "ascending"}><button onClick={onTurn}>Hours left{isFreeFirst ? <ArrowDown /> : <ArrowUp />}</button></th>
        </tr>
      </thead>
      <tbody>
        {people.map((person) => (
          <tr key={person.id}>
            <th scope="row"><button onClick={() => onOpen(person.id)}><Avatar name={person.name} /><span>{person.name}<CardDue cards={person.cards} /></span></button></th>
            {days.map((day) => (
              <td key={day} data-today={day === today() || undefined}>
                {person.week.filter((shift) => dateOf(shift.startsAt) === day).map((shift) => (
                  <span key={shift.id} className="week-shift" data-done={shift.isDone || undefined} data-now={(!shift.isDone && day === today()) || undefined}>{clientOf(shift.site)}<small>{startText(shift.startsAt)}</small></span>
                ))}
              </td>
            ))}
            <td className="num">{hoursLeft(person)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Only a card that needs attention is named. */
function CardDue({ cards }: { cards: WorkerRow["cards"] }) {
  const due = cards.find((c) => c.state !== "valid");
  if (!due) return null;
  return <small className={due.state === "expired" ? "bad" : undefined}>{`${due.name} ends ${monthDay(due.expires)}`}</small>;
}
