import { useState } from "react";
import type { Step } from "./Funnel";

const FIRST = 8;

/** Everybody one rule stopped, with the reason a recruiter can read out. Other rules they fail open on a click. */
export function RuledOut({ step }: { step: Step }) {
  const [showsAll, setShowsAll] = useState(false);
  const people = showsAll ? step.people : step.people.slice(0, FIRST);
  return (
    <div className="ruled-out">
      <ul>
        {people.map(({ id, name, reasons: [reason, ...more] }) => (
          <li key={id}>
            <span>{name}</span>
            {more.length ? (
              <details>
                <summary>{reason}<small>{`${more.length} more`}</small></summary>
                {more.map((other) => <p key={other}>{other}</p>)}
              </details>
            ) : (
              <p>{reason}</p>
            )}
          </li>
        ))}
      </ul>
      {step.people.length > people.length && <button className="link" onClick={() => setShowsAll(true)}>{`Show all ${step.people.length}`}</button>}
    </div>
  );
}
