export type Facts = {
  /** Shifts in the last 60 days: how many they were booked for and how many they came to. */
  booked60: number;
  shown60: number;
  driveMinutes: number;
  /** Other shifts in the same week. */
  shiftsThisWeek: number;
  /** This client's own rating, or null when the person has never worked there. */
  clientRating: number | null;
};

export type Factor = { name: string; detail: string; points: number; outOf: number };
export type Score = { total: number; factors: Factor[] };

const share = (n: number) => Math.min(1, Math.max(0, n));
const people = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

// Someone new gets a fair middle value, so they are neither pushed up nor hidden.
const NEW_SHOW_RATE = 0.9;
const NEW_RATING = 3.8;

/** Up to 100 points. Every factor is shown to the recruiter with the fact behind it. */
export function scoreWorker(facts: Facts): Score {
  const showRate = facts.booked60 ? facts.shown60 / facts.booked60 : NEW_SHOW_RATE;
  const factors: Factor[] = [
    {
      name: "Shows up",
      detail: facts.booked60 ? `${facts.shown60} of ${people(facts.booked60, "shift")} in 60 days` : "No shifts in 60 days yet",
      // Below 70% there is nothing left to give.
      points: Math.round(40 * share((showRate - 0.7) / 0.3)),
      outOf: 40,
    },
    { name: "Drive", detail: `${facts.driveMinutes} min`, points: Math.round(25 * share(1 - facts.driveMinutes / 60)), outOf: 25 },
    {
      // Spreads the work, so the same reliable people are not called every night.
      name: "Fair share",
      detail: facts.shiftsThisWeek ? `${people(facts.shiftsThisWeek, "other shift")} this week` : "No other shifts this week",
      points: Math.round(20 * share(1 - facts.shiftsThisWeek / 5)),
      outOf: 20,
    },
    {
      name: "Client rating",
      detail: facts.clientRating === null ? "New to this client" : `${facts.clientRating.toFixed(1)} of 5`,
      points: Math.round(15 * share(((facts.clientRating ?? NEW_RATING) - 1) / 4)),
      outOf: 15,
    },
  ];
  return { total: factors.reduce((sum, factor) => sum + factor.points, 0), factors };
}

type Ranked = { name: string; score: Score; facts: Facts };

/** Best first. Equal scores go to whoever has worked less this week, then by name, so the order never jumps. */
export const byRank = (a: Ranked, b: Ranked) =>
  b.score.total - a.score.total || a.facts.shiftsThisWeek - b.facts.shiftsThisWeek || a.name.localeCompare(b.name);
