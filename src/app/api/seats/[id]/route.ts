import { getStore } from "@/data/store";
import { seatView } from "@/server/board";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";
import { STAFF } from "@/server/session";

export const GET = route({ roles: STAFF }, async ({ params }) => seatView(await loadSchedule(getStore()), params.id));
