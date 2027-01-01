import { BadgeCheck, CalendarDays, Car } from "lucide-react";
import { Avatar } from "@/components/ui";
import { count } from "@/lib/format";
import type { Candidate } from "@/server/board";

type CandidateCardsProps = { people: Candidate[]; pickedId: string | null | undefined; onPick: (id: string) => void };

/** The people who passed every rule, best score first. */
export function CandidateCards({ people, pickedId, onPick }: CandidateCardsProps) {
  if (!people.length) return <p className="match-empty">Nobody else is left.</p>;
  return (
    <ul className="candidates">
      {people.map(({ id, name, score, facts }) => (
        <li key={id}>
          <button className="tile" aria-pressed={id === pickedId} onClick={() => onPick(id)}>
            <Avatar name={name} />
            <b>{name}</b>
            <strong>{score.total}</strong>
            <ul>
              <li><BadgeCheck />{facts.booked60 ? `Came to ${facts.shown60} of ${facts.booked60}` : "New here"}</li>
              <li><Car />{facts.driveMinutes} min drive</li>
              <li><CalendarDays />{facts.shiftsThisWeek ? `${count(facts.shiftsThisWeek, "shift")} this week` : "Free all week"}</li>
            </ul>
          </button>
        </li>
      ))}
    </ul>
  );
}
