import type { Rule } from "./candidates";

/** The hard rules in the order the code asks them, as a recruiter would say them. */
export const RULES: { id: Rule; label: string }[] = [
  { id: "do-not-return", label: "Client said no" },
  { id: "certificate", label: "No valid card" },
  { id: "overlap", label: "Already working" },
  { id: "rest", label: "Under 10 h of rest" },
  { id: "hours", label: "Over 40 hours" },
  { id: "drive", label: "Too far to drive" },
  { id: "asked", label: "Already asked" },
];

/**
 * Sorts everybody who was ruled out by the first rule they failed, so the numbers add up.
 * Rules that stopped nobody are left out.
 */
export const sieve = <P extends { rule: Rule }>(excluded: P[]) =>
  RULES.map((rule) => ({ ...rule, people: excluded.filter((person) => person.rule === rule.id) })).filter((step) => step.people.length);
