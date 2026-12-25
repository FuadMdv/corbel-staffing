import { z } from "zod";
import { getStore } from "@/data/store";
import { startOffers } from "@/server/offers";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

/** Without a name the best match is asked first. */
const body = z.object({ firstWorkerId: z.string().min(1).max(120).optional() });

export const POST = route({ roles: STAFF, body }, ({ params, body }) => startOffers(getStore(), params.id, body.firstWorkerId));
