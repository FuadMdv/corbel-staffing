import { timingSafeEqual } from "node:crypto";
import { getStore } from "@/data/store";
import { loadSchedule } from "@/server/schedule";

/** Call this every minute. It asks the next person when the ten minutes are over, also when no screen is open. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return Response.json({ error: "The scheduled job is not set up" }, { status: 404 });
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return Response.json({ error: "The secret is wrong" }, { status: 401 });
  const { at } = await loadSchedule(getStore());
  return Response.json({ at });
}
