import { notFound } from "next/navigation";
import { ClientScreen } from "@/components/clients/ClientScreen";
import { getStore } from "@/data/store";
import { clientsView } from "@/server/company";
import { loadSchedule } from "@/server/schedule";
import { requirePerson, STAFF } from "@/server/session";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePerson(STAFF);
  const { id } = await params;
  const schedule = await loadSchedule(getStore());
  const client = clientsView(schedule).find((c) => c.id === id);
  if (!client) notFound();
  const workers = schedule.workers.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  return <ClientScreen client={client} workers={workers} />;
}
