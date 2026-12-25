import { ReceiptText } from "lucide-react";
import { CardHead } from "@/components/ui";
import { dollars } from "@/lib/format";
import type { MarginView } from "@/server/company";

/** From what was billed to what was kept. The lines add up to the last one. */
export function Receipt({ name, sum }: { name: string; sum: MarginView["total"] }) {
  const lines = [
    ["Billed", dollars(sum.bill)],
    ["Pay", `−${dollars(sum.pay)}`],
    ...(sum.overtimePremium > 0 ? [["Overtime extra", `−${dollars(sum.overtimePremium)}`]] : []),
    ["Taxes and insurance", `−${dollars(sum.burden)}`],
    ["Kept", dollars(sum.margin)],
  ];
  return (
    <section className="card receipt" aria-live="polite">
      <CardHead icon={<ReceiptText />} title={name} />
      <dl>
        {lines.map(([label, amount]) => <div key={label}><dt>{label}</dt><dd>{amount}</dd></div>)}
      </dl>
    </section>
  );
}
