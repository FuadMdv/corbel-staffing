import type { RoleId } from "@/lib/types";
import type { LocalDate } from "@/lib/time";

/** A shift a client orders every working day. Weekdays: 0 is Monday. */
export type Crew = {
  id: string;
  siteId: string;
  role: RoleId;
  starts: string;
  ends: string;
  seats: number;
  weekdays: number[];
  since?: LocalDate;
  extraDays?: LocalDate[];
};

const MON_FRI = [0, 1, 2, 3, 4];

export const CREWS: Crew[] = [
  { id: "redfern-early", siteId: "redfern-forest-park", role: "forklift", starts: "05:00", ends: "13:30", seats: 4, weekdays: MON_FRI },
  { id: "redfern-pick", siteId: "redfern-forest-park", role: "picker", starts: "06:00", ends: "14:30", seats: 8, weekdays: MON_FRI },
  { id: "redfern-night", siteId: "redfern-forest-park", role: "forklift", starts: "22:00", ends: "06:30", seats: 3, weekdays: MON_FRI },
  { id: "fairburn-load", siteId: "redfern-fairburn", role: "loader", starts: "14:00", ends: "22:30", seats: 5, weekdays: MON_FRI, since: "2026-11-02" },
  { id: "bakery-line", siteId: "fennick-austell", role: "line", starts: "05:00", ends: "13:30", seats: 6, weekdays: MON_FRI },
  { id: "bakery-clean", siteId: "fennick-austell", role: "sanitation", starts: "22:00", ends: "06:30", seats: 3, weekdays: MON_FRI },
  { id: "larkmoor-lift", siteId: "larkmoor-college-park", role: "forklift", starts: "07:00", ends: "15:30", seats: 3, weekdays: MON_FRI, extraDays: ["2026-12-05", "2026-12-12"] },
  // Four ten-hour days.
  { id: "ostrander-pick", siteId: "ostrander-norcross", role: "picker", starts: "06:00", ends: "16:30", seats: 5, weekdays: [0, 1, 2, 3] },
  { id: "tallow-line", siteId: "tallow-conley", role: "line", starts: "06:00", ends: "14:30", seats: 5, weekdays: MON_FRI, extraDays: ["2026-11-21"] },
  { id: "brightwell-pack", siteId: "brightwell-tucker", role: "packer", starts: "07:00", ends: "15:30", seats: 4, weekdays: MON_FRI, since: "2026-11-16" },
];
