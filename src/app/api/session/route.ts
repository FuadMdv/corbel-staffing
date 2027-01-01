import { NextResponse } from "next/server";
import { z } from "zod";
import { SAMPLE_PEOPLE } from "@/data/accounts";
import { AppError } from "@/server/errors";
import { openRoute } from "@/server/route";
import { homeOf, isDemo, SESSION_COOKIE } from "@/server/session";

const body = z.object({ personId: z.string().max(40) });

/** Switches between the sample people. Only the demo has them. */
export const POST = openRoute({ body }, async ({ body }) => {
  const person = isDemo() ? SAMPLE_PEOPLE.find((p) => p.id === body.personId) : undefined;
  if (!person) throw new AppError(404, "We could not find this account");
  const response = NextResponse.json({ home: homeOf(person.role) });
  response.cookies.set(SESSION_COOKIE, person.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return response;
});
