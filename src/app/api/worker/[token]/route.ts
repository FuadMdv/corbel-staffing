import { z } from "zod";
import { getStore } from "@/data/store";
import { answerAsWorker, offerView } from "@/server/offers";
import { openRoute } from "@/server/route";
import { loadSchedule } from "@/server/schedule";

const body = z.object({ answer: z.enum(["yes", "no"]) });

export const GET = openRoute({}, async ({ params }) => offerView(await loadSchedule(getStore()), params.token));
export const POST = openRoute({ body }, ({ params, body }) => answerAsWorker(getStore(), params.token, body.answer));
