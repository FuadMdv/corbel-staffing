import { getStore } from "@/data/store";
import { boardView, readDay } from "@/server/board";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";
import { STAFF } from "@/server/session";

export const GET = route({ roles: STAFF }, async ({ query, person }) => boardView(await loadSchedule(getStore()), readDay(query.get("day")), person.role));
