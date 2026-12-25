import { MarginScreen } from "@/components/margin/MarginScreen";
import { getStore } from "@/data/store";
import { marginView } from "@/server/company";
import { loadSchedule } from "@/server/schedule";
import { requirePerson } from "@/server/session";

export default async function MarginPage() {
  await requirePerson(["manager"]);
  return <MarginScreen first={marginView(await loadSchedule(getStore()), null)} />;
}
