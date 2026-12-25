import { z } from "zod";
import { getStore } from "@/data/store";
import { requestLineSchema } from "@/lib/orders";
import { confirmOrder, setOrderAside } from "@/server/orders";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

const body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm"), lines: z.array(requestLineSchema).min(1).max(12) }),
  z.object({ action: z.literal("set aside") }),
]);

export const POST = route({ roles: STAFF, body }, ({ params, body }) =>
  body.action === "confirm" ? confirmOrder(getStore(), params.id, body.lines) : setOrderAside(getStore(), params.id),
);
