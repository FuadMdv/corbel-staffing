import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export type Role = "manager" | "recruiter" | "client";
export type Person = { id: string; name: string; title: string; role: Role; siteIds: string[] };

/** Sample accounts. Real sign-in replaces this file; the rest of the app only sees a Person. */
export const PEOPLE: Person[] = [
  { id: "renee", name: "Renee Calder", title: "Branch manager", role: "manager", siteIds: [] },
  { id: "luis", name: "Luis Ferrer", title: "Recruiter", role: "recruiter", siteIds: [] },
  { id: "priya", name: "Priya Nolan", title: "Site supervisor", role: "client", siteIds: ["redfern-forest-park"] },
];
export const SESSION_COOKIE = "corbel-person";
export const STAFF: Role[] = ["manager", "recruiter"];

export async function currentPerson(): Promise<Person> {
  const id = (await cookies()).get(SESSION_COOKIE)?.value;
  return PEOPLE.find((person) => person.id === id) ?? PEOPLE[0];
}

export const homeOf = (role: Role) => (role === "client" ? "/client" : "/");

/** For pages: people who may not see a screen are sent to their own first screen. */
export async function requirePerson(roles: Role[]): Promise<Person> {
  const person = await currentPerson();
  if (!roles.includes(person.role)) redirect(homeOf(person.role));
  return person;
}
