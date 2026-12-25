import { Drawer } from "@/components/Drawer";
import { percent, plainRange, shortHours } from "@/lib/format";
import { fullDate, shortDate } from "@/lib/time";
import type { WorkerRow } from "@/server/company";

const CARD_STATE = { valid: "Valid until", soon: "Renew before", expired: "Last valid day" };

export function WorkerDrawer({ person, onClose }: { person: WorkerRow; onClose: () => void }) {
  const ahead = person.week.filter((shift) => !shift.isDone);
  return (
    <Drawer title={person.name} onClose={onClose}>
      <dl className="facts">
        <div><dt>Lives in</dt><dd>{person.district}</dd></div>
        <div><dt>Longest drive</dt><dd>{person.maxDriveMinutes} min</dd></div>
        <div><dt>Hours this week</dt><dd>{shortHours(person.weekMinutes)}</dd></div>
        <div><dt>Came to work, 60 days</dt><dd>{person.booked60 ? `${person.shown60} of ${person.booked60}, ${percent(person.shown60 / person.booked60)}` : "No shifts yet"}</dd></div>
      </dl>
      <h3 className="drawer-title">Cards</h3>
      {person.cards.length ? (
        <dl className="facts">
          {person.cards.map((card) => (
            <div key={card.id}>
              <dt>{card.name}</dt>
              <dd className={card.state === "expired" ? "bad" : undefined}>{`${CARD_STATE[card.state]} ${fullDate(card.expires)}`}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="quiet">No cards. Can pick, pack and load.</p>
      )}
      <h3 className="drawer-title">Booked this week</h3>
      {ahead.length ? (
        <dl className="facts">
          {ahead.map((shift) => (
            <div key={shift.id}>
              <dt>{shortDate(shift.startsAt)}</dt>
              <dd>{shift.site}<small>{`${shift.role}, ${plainRange(shift.startsAt, shift.endsAt)}`}</small></dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="quiet">Nothing ahead. Match shows which seats are empty.</p>
      )}
      <h3 className="drawer-title">Last five shifts</h3>
      <dl className="facts">
        {person.lastShifts.map((shift) => (
          <div key={shift.id}>
            <dt>{shortDate(shift.startsAt)}</dt>
            <dd>{shift.came ? `${shift.role}, ${shift.site}` : <span className="bad">Did not come, {shift.site}</span>}</dd>
          </div>
        ))}
      </dl>
    </Drawer>
  );
}
