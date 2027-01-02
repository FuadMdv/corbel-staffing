import { Send } from "lucide-react";
import { Avatar } from "@/components/ui";
import { money } from "@/lib/format";
import { WAIT_MINUTES } from "@/lib/offers";
import type { Candidate } from "@/server/board";
import { MarginBill } from "./MarginBill";

const firstName = (name: string) => name.split(" ")[0];

type PersonPanelProps = { person: Candidate; isBest: boolean; next?: Candidate; isBusy: boolean; onSend: () => void };

/** One person for this seat and the offer. The points and the money behind the two figures open on a click. */
export function PersonPanel({ person, isBest, next, isBusy, onSend }: PersonPanelProps) {
  return (
    <>
      <div className="person-line">
        <Avatar name={person.name} />
        <div>
          <h2>{person.name}</h2>
          <p>{isBest ? "Best match" : "Your pick"}</p>
        </div>
      </div>
      <details name="figure" open>
        <summary><strong>{person.score.total}</strong> of 100 points</summary>
        <dl className="factors points">
          {person.score.factors.map((factor) => (
            <div key={factor.name}>
              <dt>{factor.name}<small>{factor.detail}</small></dt>
              <dd>{factor.points}<small> of {factor.outOf}</small></dd>
              <dd className="factor-bar" aria-hidden><i style={{ width: `${(factor.points / factor.outOf) * 100}%` }} /></dd>
            </div>
          ))}
        </dl>
      </details>
      <details name="figure">
        <summary><strong>{money(person.margin.margin)}</strong> margin</summary>
        <MarginBill margin={person.margin} />
      </details>
      <div className="send">
        <button className="btn btn-primary" disabled={isBusy} onClick={onSend}><Send />Send offer to {firstName(person.name)}</button>
        {next && <small>{`No answer in ${WAIT_MINUTES} minutes? ${firstName(next.name)} is asked next.`}</small>}
      </div>
    </>
  );
}
