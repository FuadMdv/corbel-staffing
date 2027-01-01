import { z } from "zod";
import { getStore } from "@/data/store";
import { now } from "@/lib/clock";
import { AppError } from "@/server/errors";
import { route } from "@/server/route";

const body = z.object({ seatId: z.string().min(1).max(120) });

export const POST = route({ roles: ["client"], body }, async ({ person, body }) => {
  if (!(await getStore().markNoShow(person.siteIds, body.seatId, now()))) throw new AppError(409, "These hours can no longer be changed");
});
