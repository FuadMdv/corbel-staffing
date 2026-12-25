import { WorkersScreen } from "@/components/workers/WorkersScreen";
import { getStore } from "@/data/store";
import { workersView } from "@/server/company";
import { loadSchedule } from "@/server/schedule";
import { requirePerson, STAFF } from "@/server/session";

export default async function WorkersPage() {
  await requirePerson(STAFF);
  return <WorkersScreen view={workersView(await loadSchedule(getStore()))} />;
}
