const STEPS = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** The top of a chart: a round number at or above the highest column, whose half is round too. */
export function chartTop(highest: number): number {
  for (let power = 1; ; power *= 10) {
    const half = STEPS.map((step) => step * power).find((step) => Number.isInteger(step) && step * 2 >= highest);
    if (half) return half * 2;
  }
}
