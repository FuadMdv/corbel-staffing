import { z } from "zod";
import { payrollCsv } from "@/adapters/payroll";
import { getStore } from "@/data/store";
import { weekStartOf } from "@/lib/time";
import { payrollRows } from "@/server/company";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";

export const GET = route({ roles: ["manager"] }, async ({ query }) => {
  const week = weekStartOf(z.iso.date().parse(query.get("week")));
  const csv = payrollCsv(payrollRows(await loadSchedule(getStore()), week));
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="corbel-hours-${week}.csv"` } });
});
