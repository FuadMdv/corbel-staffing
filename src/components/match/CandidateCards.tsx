import { BadgeCheck, Car, Moon } from "lucide-react";
import { Avatar } from "@/components/ui";
import { count, shortHours } from "@/lib/format";
import { DAY } from "@/lib/time";
import type { Candidate } from "@/server/board";

type CandidateCardsProps = { people: Candidate[]; pickedId: string | null | undefined; onPick: (id: string) => void };

function restText(minutes: number | null) {
  if (minutes === null) return "Free all week";
  return `${minutes >= 2 * DAY ? count(Math.floor(minutes / DAY), "day") : shortHours(minutes)} of rest`;
}

/** The people who passed every rule, best score first. */
export function CandidateCards({ people, pickedId, onPick }: CandidateCardsProps) {
  if (!people.length) return <p className="match-empty">Nobody else is left. Open a number above to see who each rule stopped.</p>;
  return (
    <ul className="candidates">
      {people.map(({ id, name, score, facts, restMinutes }) => (
        <li key={id}>
          <button aria-pressed={id === pickedId} onClick={() => onPick(id)}>
            <Avatar name={name} />
            <b>{name}</b>
            <strong>{score.total}</strong>
            <span><BadgeCheck />{facts.booked60 ? `Came to ${facts.shown60} of ${facts.booked60}` : "New here"}</span>
            <span><Moon />{restText(restMinutes)}</span>
            <span><Car />{facts.driveMinutes} min drive</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
