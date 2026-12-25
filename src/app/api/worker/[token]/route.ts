import { z } from "zod";
import { getStore } from "@/data/store";
import { answerAsWorker, offerView } from "@/server/offers";
import { route } from "@/server/route";
import { loadSchedule } from "@/server/schedule";

const body = z.object({ answer: z.enum(["yes", "no"]) });

export const GET = route({ roles: "anyone" }, async ({ params }) => offerView(await loadSchedule(getStore()), params.token));
export const POST = route({ roles: "anyone", body }, ({ params, body }) => answerAsWorker(getStore(), params.token, body.answer));
