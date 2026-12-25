import { ClientsScreen } from "@/components/clients/ClientsScreen";
import { getStore } from "@/data/store";
import { clientsView } from "@/server/company";
import { loadSchedule } from "@/server/schedule";
import { requirePerson, STAFF } from "@/server/session";

export default async function ClientsPage() {
  await requirePerson(STAFF);
  return <ClientsScreen clients={clientsView(await loadSchedule(getStore()))} />;
}
