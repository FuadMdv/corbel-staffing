import { Avatar } from "@/components/ui";
import { count, shortHours } from "@/lib/format";
import { DAY } from "@/lib/time";
import type { Candidate } from "@/server/board";

type CandidateTableProps = { people: Candidate[]; pickedId: string | null | undefined; onPick: (id: string) => void };

function restText(minutes: number | null) {
  if (minutes === null) return "Free";
  return minutes >= 2 * DAY ? count(Math.floor(minutes / DAY), "day") : shortHours(minutes);
}

/** The people who passed every rule, best score first. */
export function CandidateTable({ people, pickedId, onPick }: CandidateTableProps) {
  if (!people.length) return <p className="match-empty">Nobody else is left. Open a number above to see who each rule stopped.</p>;
  return (
    <table className="match-table">
      <thead>
        <tr><th>Name</th><th className="num">Rest</th><th className="num">Came to work</th><th className="num">Drive</th><th className="num">Score</th></tr>
      </thead>
      <tbody>
        {people.map((person) => (
          <tr key={person.id} data-open={person.id === pickedId || undefined}>
            <td><button onClick={() => onPick(person.id)}><Avatar name={person.name} />{person.name}</button></td>
            <td className="num">{restText(person.restMinutes)}</td>
            <td className="num">{person.facts.booked60 ? `${person.facts.shown60} of ${person.facts.booked60}` : "New"}</td>
            <td className="num">{person.facts.driveMinutes} min</td>
            <td className="num"><b>{person.score.total}</b></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
