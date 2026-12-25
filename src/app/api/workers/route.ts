import { getStore } from "@/data/store";
import { workersView } from "@/server/company";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";
import { STAFF } from "@/server/session";

export const GET = route({ roles: STAFF }, async () => workersView(await loadSchedule(getStore())));
