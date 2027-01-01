import { z } from "zod";
import { getStore } from "@/data/store";
import { messageFromWorker } from "@/server/offers";
import { openRoute } from "@/server/route";

const body = z.object({ text: z.string().trim().min(1).max(300) });

export const POST = openRoute({ body }, ({ params, body }) => messageFromWorker(getStore(), params.token, body.text));
