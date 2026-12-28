import { useState } from "react";
import { RoleIcon } from "@/components/RoleIcon";
import { Seat } from "@/components/seat/Seat";
import { count, plainRange } from "@/lib/format";
import { lineTimes, type OrderContext, type RequestLine } from "@/lib/orders";
import { ROLES } from "@/lib/roles";
import { clockText, shortDate } from "@/lib/time";
import { LineControl, LINE_FIELDS } from "./LineControl";

/** A longer row of seats would not be counted at a glance. */
const MOST_SEATS = 12;

type RequestLineCardProps = {
  line: RequestLine;
  context: OrderContext;
  isLocked: boolean;
  isActive: boolean;
  onChange: (line: RequestLine) => void;
  onActive: (id: string | null) => void;
};

function peopleText({ people, role }: RequestLine) {
  const [one, many] = role ? ROLES[role].people : ["person", "people"];
  return people ? count(people, one, many) : `Some ${many}`;
}

/** Only what is known. Facts the email left out are asked below, so they are not repeated here. */
function whenAndWhere(line: RequestLine, { sites }: OrderContext) {
  const times = lineTimes(line);
  const start = line.starts && line.date ? `from ${clockText(`${line.date}T${line.starts}`)}` : null;
  return [line.date && shortDate(line.date), times ? plainRange(times.startsAt, times.endsAt) : start, sites.find((s) => s.id === line.siteId)?.name].filter(Boolean).join(", ");
}

/** One shift request in plain words. A person can correct every field. */
export function RequestLineCard({ line, context, isLocked, isActive, onChange, onActive }: RequestLineCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  return (
    <article className="tile request-line" data-short data-active={isActive || undefined} onMouseEnter={() => onActive(line.id)} onMouseLeave={() => onActive(null)}>
      <h3>{line.role && <RoleIcon role={line.role} />}{peopleText(line)}</h3>
      {!isLocked && <button className="link" onClick={() => setIsEditing(!isEditing)}>{isEditing ? "Done" : "Change"}</button>}
      <p>{whenAndWhere(line, context)}</p>
      {!!line.people && line.people <= MOST_SEATS && <div className="seats" aria-hidden="true">{Array.from({ length: line.people }, (_, i) => <Seat key={i} worker={null} state="open" />)}</div>}
      {isEditing && (
        <div className="request-fields">
          {LINE_FIELDS.map(({ field, label }) => (
            <label key={field} className="field" data-field={field}>
              <span>{label}</span>
              <LineControl field={field} value={line[field]} context={context} onChange={(value) => onChange({ ...line, [field]: value })} />
            </label>
          ))}
        </div>
      )}
    </article>
  );
}
