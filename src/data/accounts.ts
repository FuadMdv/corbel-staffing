import type { Person } from "@/server/session";

/** The sample people of the demo, one per role. A company has its own in the table `profiles`. */
export const SAMPLE_PEOPLE: Person[] = [
  { id: "renee", name: "Renee Calder", title: "Branch manager", role: "manager", siteIds: [] },
  { id: "luis", name: "Luis Ferrer", title: "Recruiter", role: "recruiter", siteIds: [] },
  { id: "priya", name: "Priya Nolan", title: "Site supervisor", role: "client", siteIds: ["redfern-forest-park"] },
];
