import { z } from "zod";
import { getStore } from "@/data/store";
import { answerAsStaff } from "@/server/offers";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

const body = z.object({ answer: z.enum(["yes", "no"]) });

export const POST = route({ roles: STAFF, body }, ({ params, body }) => answerAsStaff(getStore(), params.id, body.answer));
