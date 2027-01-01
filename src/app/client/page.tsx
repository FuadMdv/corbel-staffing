import { AppFrame } from "@/components/AppFrame";
import { ClientSiteScreen } from "@/components/client-site/ClientSiteScreen";
import { getStore } from "@/data/store";
import { tomorrow } from "@/lib/clock";
import { clientDayView } from "@/server/company";
import { loadSchedule } from "@/server/schedule";
import { requirePerson } from "@/server/session";

export default async function ClientPage() {
  const person = await requirePerson(["client"]);
  const view = clientDayView(await loadSchedule(getStore()), person.siteIds, tomorrow());
  return (
    <AppFrame person={person}>
      <ClientSiteScreen first={view} />
    </AppFrame>
  );
}
