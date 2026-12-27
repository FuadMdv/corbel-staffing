import { RoleIcon } from "@/components/RoleIcon";
import { money } from "@/lib/format";
import type { ClientView } from "@/server/company";

/** One hour the client pays for, cut into what the worker gets, what taxes and insurance take, and what we keep. */
export function HourSplit({ rates }: { rates: ClientView["rates"] }) {
  const highest = Math.max(...rates.map(({ bill }) => bill));
  return (
    <ul className="hour-split">
      {rates.map(({ roleId, role, bill, pay, burden, margin }) => (
        <li key={role}>
          <h3><RoleIcon role={roleId} />{role}<span>{money(bill)}</span></h3>
          <div style={{ width: `${(bill / highest) * 100}%` }}>
            <p style={{ flexGrow: pay }}><b>{money(pay)}</b><small>Pay</small></p>
            <p style={{ flexGrow: burden }} data-small><b>{money(burden)}</b><small>Taxes</small></p>
            <p style={{ flexGrow: margin }} data-kept><b>{money(margin)}</b><small>We keep</small></p>
          </div>
        </li>
      ))}
    </ul>
  );
}
