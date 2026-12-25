import { NextResponse } from "next/server";
import { z } from "zod";
import { AppError } from "@/server/errors";
import { route } from "@/server/route";
import { homeOf, PEOPLE, SESSION_COOKIE } from "@/server/session";

const body = z.object({ personId: z.string().max(40) });

/** Switches between the sample accounts. Real sign-in replaces this route. */
export const POST = route({ roles: "anyone", body }, async ({ body }) => {
  const person = PEOPLE.find((p) => p.id === body.personId);
  if (!person) throw new AppError(404, "We could not find this account");
  const response = NextResponse.json({ home: homeOf(person.role) });
  response.cookies.set(SESSION_COOKIE, person.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  return response;
});
