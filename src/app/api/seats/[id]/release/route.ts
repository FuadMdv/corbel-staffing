import { getStore } from "@/data/store";
import { releaseSeat } from "@/server/offers";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

export const POST = route({ roles: STAFF }, ({ params }) => releaseSeat(getStore(), params.id));
