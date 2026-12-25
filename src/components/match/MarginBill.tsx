import { money, percent } from "@/lib/format";
import { marginShare } from "@/lib/margin";
import type { Candidate } from "@/server/board";

/** From what the client pays to what the agency keeps, for one seat. */
export function MarginBill({ margin }: { margin: Candidate["margin"] }) {
  const lines = [
    ["Client pays", money(margin.bill)],
    [`Pay, ${money(margin.payRate)} an hour`, `−${money(margin.pay)}`],
    ...(margin.overtimePremium > 0 ? [["Overtime extra", `−${money(margin.overtimePremium)}`]] : []),
    ["Taxes and insurance", `−${money(margin.burden)}`],
    ["Share we keep", percent(marginShare(margin))],
  ];
  return (
    <dl className="factors">
      {lines.map(([name, amount]) => <div key={name}><dt>{name}</dt><dd>{amount}</dd></div>)}
    </dl>
  );
}
