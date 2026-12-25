import { z } from "zod";
import { getStore } from "@/data/store";
import { addOrder, ordersView } from "@/server/orders";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

const body = z.object({ clientId: z.string().min(1).max(60), text: z.string().trim().min(10).max(5000) });

export const GET = route({ roles: STAFF }, () => ordersView(getStore()));
export const POST = route({ roles: STAFF, body }, ({ body }) => addOrder(getStore(), body));
