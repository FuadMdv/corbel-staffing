import { z } from "zod";
import { getStore } from "@/data/store";
import { today } from "@/lib/clock";
import { AppError } from "@/server/errors";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

const added = z.object({ workerId: z.string().min(1).max(60), reason: z.string().trim().min(3).max(200) });
const removed = z.object({ workerId: z.string().min(1).max(60) });

export const POST = route({ roles: STAFF, body: added }, async ({ params, body }) => {
  const store = getStore();
  const [clients, workers] = await Promise.all([store.clients(), store.workers()]);
  if (!clients.some((c) => c.id === params.id) || !workers.some((w) => w.id === body.workerId)) throw new AppError(404, "We could not find this person or client");
  await store.addDoNotReturn(params.id, { ...body, since: today() });
});

export const DELETE = route({ roles: STAFF, body: removed }, ({ params, body }) => getStore().removeDoNotReturn(params.id, body.workerId));
