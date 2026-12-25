import type { Client, Site, Spot } from "@/lib/types";

/** Rough miles east and north of downtown, enough to compare drives. */
export const DISTRICTS = {
  "East Point": { east: -4, north: -6 },
  "College Park": { east: -4, north: -8 },
  Hapeville: { east: -1, north: -7 },
  "Forest Park": { east: 2, north: -10 },
  Riverdale: { east: -1, north: -13 },
  Jonesboro: { east: 2, north: -16 },
  "Union City": { east: -9, north: -12 },
  Fairburn: { east: -12, north: -14 },
  Conley: { east: 4, north: -8 },
  Ellenwood: { east: 8, north: -10 },
  Mableton: { east: -10, north: 5 },
  Austell: { east: -14, north: 4 },
  Smyrna: { east: -7, north: 10 },
  Marietta: { east: -9, north: 15 },
  Doraville: { east: 7, north: 11 },
  Norcross: { east: 11, north: 15 },
  Tucker: { east: 10, north: 8 },
  Decatur: { east: 6, north: 2 },
} satisfies Record<string, Spot>;
export type District = keyof typeof DISTRICTS;

const site = (id: string, clientId: string, name: string, district: District, bring: string): Site => ({ id, clientId, name, district, spot: DISTRICTS[district], bring });

export const SITES: Site[] = [
  site("redfern-forest-park", "redfern", "Redfern, Forest Park", "Forest Park", "Steel-toe boots and a warm layer"),
  site("redfern-fairburn", "redfern", "Redfern, Fairburn", "Fairburn", "Steel-toe boots and a warm layer"),
  site("fennick-austell", "fennick", "Fennick Bakery", "Austell", "Non-slip shoes. Hair nets are given out at the door"),
  site("larkmoor-college-park", "larkmoor", "Larkmoor Beverages", "College Park", "Steel-toe boots and your forklift card"),
  site("ostrander-norcross", "ostrander", "Ostrander Parts", "Norcross", "Closed shoes and safety glasses"),
  site("tallow-conley", "tallow", "Tallow & Reed Foods", "Conley", "Non-slip shoes. Hair nets are given out at the door"),
  site("brightwell-tucker", "brightwell", "Brightwell Packaging", "Tucker", "Closed shoes"),
];

/** Do-not-return lists name workers by their id, which seed.ts builds from the name. */
export const CLIENTS: Client[] = [
  {
    id: "redfern",
    name: "Redfern Cold Storage",
    contact: { name: "Priya Nolan", email: "priya@redferncold.example" },
    paysOvertime: false,
    rates: [
      { role: "picker", bill: 2425, pay: 1650 },
      { role: "loader", bill: 2540, pay: 1725 },
      { role: "forklift", bill: 3015, pay: 2000 },
    ],
    doNotReturn: [{ workerId: "curtis-vann", reason: "Left before the end of two shifts", since: "2026-11-09" }],
  },
  {
    id: "fennick",
    name: "Fennick Bakery",
    contact: { name: "Martin Bloom", email: "martin@fennickbakery.example" },
    paysOvertime: false,
    rates: [
      { role: "line", bill: 2410, pay: 1625 },
      { role: "sanitation", bill: 2720, pay: 1750 },
    ],
    doNotReturn: [{ workerId: "bree-colson", reason: "Did not follow hand-washing rules", since: "2026-10-28" }],
  },
  {
    id: "larkmoor",
    name: "Larkmoor Beverages",
    contact: { name: "Gail Prentiss", email: "gail@larkmoor.example" },
    paysOvertime: true,
    rates: [
      { role: "forklift", bill: 2840, pay: 2025 },
      { role: "loader", bill: 2480, pay: 1725 },
    ],
    doNotReturn: [{ workerId: "devon-ashby", reason: "Damaged a rack and did not report it", since: "2026-11-20" }],
  },
  {
    id: "ostrander",
    name: "Ostrander Parts",
    contact: { name: "Neil Barrow", email: "neil@ostrander.example" },
    paysOvertime: false,
    rates: [{ role: "picker", bill: 2590, pay: 1675 }],
    doNotReturn: [],
  },
  {
    id: "tallow",
    name: "Tallow & Reed Foods",
    contact: { name: "Rosa Delgado", email: "rosa@tallowreed.example" },
    paysOvertime: false,
    rates: [
      { role: "line", bill: 2280, pay: 1600 },
      { role: "sanitation", bill: 2590, pay: 1750 },
    ],
    doNotReturn: [],
  },
  {
    id: "brightwell",
    name: "Brightwell Packaging",
    contact: { name: "Hal Winslow", email: "hal@brightwell.example" },
    paysOvertime: false,
    rates: [
      { role: "packer", bill: 2410, pay: 1625 },
      { role: "picker", bill: 2430, pay: 1650 },
    ],
    doNotReturn: [],
  },
];
