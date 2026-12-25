import type { Certificate, CertificateId } from "@/lib/types";
import type { District } from "./places";

/** `crew` is the shift this person works every day; people without one fill the gaps. `misses` is the chance of a no-show. */
export type PersonSeed = {
  name: string;
  district: District;
  crew?: string;
  cards: Certificate[];
  maxDrive: number;
  payFloor: number;
  misses: number;
};

const cards = (list: Partial<Record<CertificateId, string>>): Certificate[] =>
  Object.entries(list).map(([id, expires]) => ({ id: id as CertificateId, expires }));

const person = (name: string, district: District, crew: string | undefined, list: Partial<Record<CertificateId, string>>, misses = 0.03, payFloor = 1600, maxDrive = 45): PersonSeed =>
  ({ name, district, crew, cards: cards(list), maxDrive, payFloor, misses });

export const PEOPLE: PersonSeed[] = [
  // Regular crews
  person("Terrence Boyd", "Forest Park", "redfern-early", { forklift: "2028-03-14" }, 0.02, 2050),
  person("Alma Reyes", "Riverdale", "redfern-early", { forklift: "2027-08-02" }),
  person("Keisha Lowell", "Hapeville", "redfern-pick", {}),
  person("Jorge Medina", "Forest Park", "redfern-pick", { food: "2027-05-11" }),
  person("Tamika Ross", "Jonesboro", "redfern-pick", {}, 0.05),
  person("Eli Granger", "Conley", "redfern-pick", {}),
  person("Nadia Osei", "Forest Park", "redfern-pick", {}, 0.02, 1700),
  person("Victor Salas", "Riverdale", "redfern-pick", {}),
  person("Corinne Webb", "East Point", "redfern-pick", {}, 0.06),
  person("Dwight Palmer", "Jonesboro", "redfern-night", { forklift: "2027-02-20" }),
  person("Imani Fuller", "Forest Park", "redfern-night", { forklift: "2028-01-09" }, 0.02),
  person("Hector Luna", "Conley", "redfern-night", { forklift: "2027-10-30" }, 0.04, 2075),
  person("Paula Quinn", "Fairburn", "fairburn-load", {}),
  person("Andre Whitlow", "Union City", "fairburn-load", {}),
  person("Sergio Pina", "Union City", "fairburn-load", {}, 0.05),
  person("Marcus Teel", "College Park", "fairburn-load", {}),
  person("Lena Horvath", "Fairburn", "fairburn-load", {}, 0.02, 1775),
  person("Rosalind Achebe", "Mableton", "bakery-line", { food: "2027-06-18" }),
  person("Diego Fuentes", "Austell", "bakery-line", { food: "2027-04-02" }),
  person("Joanne Kitt", "Smyrna", "bakery-line", { food: "2028-02-25" }),
  person("Karim Nassar", "Austell", "bakery-line", { food: "2027-01-08" }, 0.05),
  person("Beth Orozco", "Mableton", "bakery-line", { food: "2027-11-15" }),
  person("Leon Pratt", "Austell", "bakery-clean", { food: "2027-03-19", chemical: "2027-03-19" }),
  person("Yvonne Tate", "Mableton", "bakery-clean", { food: "2027-09-07", chemical: "2027-12-01" }),
  person("Glenn Abbott", "College Park", "larkmoor-lift", { forklift: "2027-07-21" }, 0.02),
  person("Monique Sears", "East Point", "larkmoor-lift", { forklift: "2028-04-12" }),
  person("Caleb Norris", "Norcross", "ostrander-pick", {}),
  person("Minh Tran", "Norcross", "ostrander-pick", {}, 0.02),
  person("Dolores Vega", "Doraville", "ostrander-pick", {}),
  person("Isaac Bell", "Tucker", "ostrander-pick", {}, 0.05),
  person("Hana Lim", "Doraville", "ostrander-pick", {}),
  person("Carla Benitez", "Conley", "tallow-line", { food: "2027-08-30" }),
  person("Reggie Stokes", "Ellenwood", "tallow-line", { food: "2027-02-11" }, 0.05),
  person("Fatou Diallo", "Forest Park", "tallow-line", { food: "2028-01-22" }),
  person("Omar Castile", "Decatur", "tallow-line", { food: "2027-10-05" }),
  person("Trish Malone", "Tucker", "brightwell-pack", {}),
  person("Benny Cho", "Decatur", "brightwell-pack", {}, 0.04),
  person("Wanda Pierce", "Doraville", "brightwell-pack", {}),
  person("Luther Gaines", "Tucker", "brightwell-pack", {}, 0.02, 1650),

  // People who fill the gaps
  person("Marisol Acosta", "Forest Park", undefined, { forklift: "2027-09-12" }, 0.02, 2000),
  person("Darnell Hughes", "College Park", undefined, { forklift: "2028-02-03" }, 0.05, 2050),
  person("Ray Kowalski", "Tucker", undefined, { forklift: "2027-06-06", food: "2027-06-06" }, 0.03, 1650, 60),
  person("Simone Archer", "Riverdale", undefined, { forklift: "2027-01-03" }, 0.04, 2000),
  person("Tobias Lund", "Conley", undefined, { forklift: "2027-12-19" }, 0.1, 1950),
  person("Devon Ashby", "East Point", undefined, { forklift: "2027-05-27" }, 0.08, 2000),
  person("Curtis Vann", "Jonesboro", undefined, { forklift: "2028-06-01" }, 0.14, 1900),
  person("Wes Holloway", "Ellenwood", undefined, { forklift: "2026-12-16" }, 0.04, 2000),
  person("Patrice Dunn", "Union City", undefined, { forklift: "2027-11-02" }, 0.06, 2025),
  person("Lucia Ferrand", "Austell", undefined, { food: "2027-07-14", chemical: "2027-07-14" }, 0.02, 1700),
  person("Miguel Ortega", "Mableton", undefined, { food: "2027-05-05", chemical: "2027-05-05" }, 0.05, 1750),
  person("Bree Colson", "Austell", undefined, { food: "2027-02-28", chemical: "2027-08-16" }, 0.05),
  person("Anton Reese", "Smyrna", undefined, { food: "2027-10-21", chemical: "2028-01-17" }, 0.03, 1800),
  person("Denise Okafor", "East Point", undefined, { food: "2027-04-09", chemical: "2027-04-09" }, 0.04, 1750),
  person("Felix Moreau", "Decatur", undefined, { food: "2028-03-03" }, 0.07),
  person("Gwen Tillman", "Conley", undefined, { food: "2027-06-27" }, 0.03),
  person("Priscilla Yates", "Hapeville", undefined, { food: "2027-12-12" }, 0.02),
  person("Jamal Whitaker", "Mableton", undefined, { food: "2027-03-31" }, 0.04),
  person("Noemi Cruz", "Forest Park", undefined, {}, 0.03),
  person("Harold Finch", "Jonesboro", undefined, {}, 0.12),
  person("Shauna Beck", "Riverdale", undefined, {}, 0.04, 1675),
  person("Ivan Petrov", "Doraville", undefined, {}, 0.05),
  person("Cassie Monroe", "Decatur", undefined, {}, 0.02),
  person("Kofi Mensah", "Tucker", undefined, {}, 0.03),
];
