import { getStore } from "@/data/store";
import { askNextNow } from "@/server/offers";
import { route } from "@/server/route";
import { STAFF } from "@/server/session";

export const POST = route({ roles: STAFF }, ({ params }) => askNextNow(getStore(), params.id));
