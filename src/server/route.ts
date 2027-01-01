import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AppError } from "./errors";
import { currentPerson, type Person, type Role } from "./session";

type Call<Body, Who> = { person: Who; params: Record<string, string>; query: URLSearchParams; body: Body };
type Run<Body, Who> = (call: Call<Body, Who>) => Promise<unknown>;

const fail = (status: number, message: string) => NextResponse.json({ error: message }, { status });

/** Checks the person and the input before a route runs, and turns known errors into plain answers. */
function answer<Body, Who>(body: z.ZodType<Body> | undefined, knowPerson: () => Promise<Who>, run: Run<Body, Who>) {
  return async (request: NextRequest, context: { params: Promise<Record<string, string> | undefined> }) => {
    try {
      const person = await knowPerson();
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

async function personWith(roles: Role[]) {
  const person = await currentPerson();
  if (!person) throw new AppError(401, "Sign in first");
  if (!roles.includes(person.role)) throw new AppError(403, "You do not have access to this");
  return person;
}

export const route = <Body = undefined>({ roles, body }: { roles: Role[]; body?: z.ZodType<Body> }, run: Run<Body, Person>) => answer(body, () => personWith(roles), run);

/** Open to everybody. Only for the worker's link, where the secret token is the key, and for the switch of the demo. */
export const openRoute = <Body = undefined>({ body }: { body?: z.ZodType<Body> }, run: Run<Body, null>) => answer(body, async () => null, run);
