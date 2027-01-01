import { z } from "zod";
import { getStore } from "@/data/store";
import { now } from "@/lib/clock";
import { route } from "@/server/route";

const body = z.object({ date: z.iso.date() });

export const POST = route({ roles: ["client"], body }, async ({ person, body }) => ({ approved: await getStore().approveHours(person.siteIds, body.date, now()) }));
