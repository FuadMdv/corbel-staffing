import { orderDates, type LineField, type OrderContext, type RequestLine } from "@/lib/orders";
import { ROLES } from "@/lib/roles";
import { shortDate } from "@/lib/time";
import { ROLE_IDS, type RoleId } from "@/lib/types";

export const LINE_FIELDS: { field: LineField; label: string }[] = [
  { field: "people", label: "People" },
  { field: "role", label: "Work" },
  { field: "siteId", label: "Site" },
  { field: "date", label: "Day" },
  { field: "starts", label: "Starts" },
  { field: "ends", label: "Ends" },
];

/** What a person may choose for a field with a fixed list. */
function choicesFor(field: "role" | "siteId" | "date", { sites, agreedRoles, today }: OrderContext, value: string | null) {
  if (field === "siteId") return sites.map(({ id, name }) => ({ id, name }));
  if (field === "date") return orderDates(today).map((date) => ({ id: date, name: shortDate(date) }));
  // Work without an agreed rate stays visible, so the question about it makes sense.
  const roles = value && !agreedRoles.includes(value as RoleId) ? [...ROLE_IDS] : agreedRoles;
  return roles.map((id) => ({ id, name: ROLES[id].name }));
}

type LineControlProps = { field: LineField; value: RequestLine[LineField]; context: OrderContext; onChange: (value: RequestLine[LineField]) => void };

/** The right input for one field of a request. */
export function LineControl({ field, value, context, onChange }: LineControlProps) {
  if (field === "people") return <input type="number" min={1} max={40} value={value ?? ""} onChange={(e) => onChange(Number(e.target.value) || null)} />;
  if (field === "starts" || field === "ends") return <input type="time" value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} />;
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="" disabled>Choose</option>
      {choicesFor(field, context, value as string | null).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
    </select>
  );
}
