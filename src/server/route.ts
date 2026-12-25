import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "./errors";
import { currentPerson, type Person, type Role } from "./session";

type Options<Body> = {
  /** Who may call it. "anyone" is only for the worker's link, where the secret token is the key. */
  roles: Role[] | "anyone";
  body?: z.ZodType<Body>;
};
type Call<Body> = { person: Person; params: Record<string, string>; query: URLSearchParams; body: Body };

const fail = (status: number, message: string) => NextResponse.json({ error: message }, { status });

/** Checks the role and the input before a route runs, and turns known errors into plain answers. */
export function route<Body = undefined>({ roles, body }: Options<Body>, run: (call: Call<Body>) => Promise<unknown>) {
  return async (request: NextRequest, context: { params: Promise<Record<string, string> | undefined> }) => {
    try {
      const person = await currentPerson();
      if (roles !== "anyone" && !roles.includes(person.role)) return fail(403, "You do not have access to this");

      // Next gives no params object to routes without a dynamic part.
      const params = z.record(z.string(), z.string().min(1).max(120)).parse((await context.params) ?? {});
      const input = body ? body.parse(await request.json().catch(() => null)) : (undefined as Body);
      const result = await run({ person, params, query: request.nextUrl.searchParams, body: input });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof z.ZodError) return fail(400, "Some of the details are missing or not valid");
      if (error instanceof AppError) return fail(error.status, error.message);
      console.error(error);
      return fail(500, "Something went wrong. Please try again");
    }
  };
}
