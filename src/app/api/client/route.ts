import { getStore } from "@/data/store";
import { tomorrow } from "@/lib/clock";
import { clientDayView } from "@/server/company";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";

export const GET = route({ roles: ["client"] }, async ({ person }) => clientDayView(await loadSchedule(getStore()), person.siteIds, tomorrow()));
