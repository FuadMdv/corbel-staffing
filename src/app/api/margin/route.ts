import { getStore } from "@/data/store";
import { marginView } from "@/server/company";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";

export const GET = route({ roles: ["manager"] }, async ({ query }) => marginView(await loadSchedule(getStore()), query.get("week")));
