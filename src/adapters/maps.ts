import type { Spot } from "@/lib/types";

export interface Maps {
  driveMinutes(from: Spot, to: Spot): number;
}

/** Straight-line miles, stretched for real roads, at an average city speed. Good enough to rank; replace with a routing service. */
export const estimatedMaps: Maps = {
  driveMinutes(from, to) {
    const miles = Math.hypot(from.east - to.east, from.north - to.north);
    const ROAD_FACTOR = 1.25;
    const MILES_PER_HOUR = 32;
    const PARKING = 4;
    return Math.round(PARKING + ((miles * ROAD_FACTOR) / MILES_PER_HOUR) * 60);
  },
};
