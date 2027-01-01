import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { companyDatabase } from "@/company/database";
import { signedInStaff } from "@/company/session";
import { SAMPLE_PEOPLE } from "@/data/accounts";

export type Role = "manager" | "recruiter" | "client";
export type Person = { id: string; name: string; title: string; role: Role; siteIds: string[] };

export const SESSION_COOKIE = "corbel-person";
export const STAFF: Role[] = ["manager", "recruiter"];
const TITLES: Record<Role, string> = { manager: "Branch manager", recruiter: "Recruiter", client: "Site supervisor" };

/** With a company database people sign in. The public demo has no accounts, and a cookie names the sample person. */
export const isDemo = () => companyDatabase() === null;

/** Null when nobody is signed in. */
export async function currentPerson(): Promise<Person | null> {
  if (isDemo()) {
    const id = (await cookies()).get(SESSION_COOKIE)?.value;
    return SAMPLE_PEOPLE.find((person) => person.id === id) ?? SAMPLE_PEOPLE[0];
  }
  const row = await signedInStaff();
  // Workers have no account here. They answer from the link in their text message.
  if (!row || !(String(row.role) in TITLES)) return null;
  const role = row.role as Role;
  return { id: String(row.id), name: String(row.name), title: row.title ? String(row.title) : TITLES[role], role, siteIds: row.site_ids as string[] };
}

export const homeOf = (role: Role) => (role === "client" ? "/client" : "/");

/** For pages: people who may not see a screen are sent to their own first screen. */
export async function requirePerson(roles: Role[]): Promise<Person> {
  const person = await currentPerson();
  if (!person) redirect("/sign-in");
  if (!roles.includes(person.role)) redirect(homeOf(person.role));
  return person;
}
