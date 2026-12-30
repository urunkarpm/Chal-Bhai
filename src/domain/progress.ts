export type DailyTotals = Record<string, number>;

/** Local calendar date key (not UTC), matching the app's midnight day boundary. */
export function localDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Read an already-aggregated daily total. Never add raw records from multiple sources. */
export function getStepsForDate(totals: DailyTotals, date: Date): number {
  const value = totals[localDateKey(date)] ?? 0;
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

/** Replace the day's aggregate total; this is deliberately not an additive operation. */
export function withDailyTotal(totals: DailyTotals, date: Date, steps: number): DailyTotals {
  const safeSteps = Number.isFinite(steps) ? Math.max(0, Math.floor(steps)) : 0;
  return { ...totals, [localDateKey(date)]: safeSteps };
}

/**
 * Count consecutive goal-completed local days. If today is not complete yet,
 * yesterday is the anchor so an in-progress day does not break the streak.
 */
export function calculateStreak(totals: DailyTotals, goal: number, now: Date): number {
  if (!Number.isFinite(goal) || goal <= 0) return 0;
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (getStepsForDate(totals, cursor) < goal) cursor.setDate(cursor.getDate() - 1);

  let streak = 0;
  while (getStepsForDate(totals, cursor) >= goal) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function getGoalProgress(steps: number, goal: number) {
  const safeSteps = Number.isFinite(steps) ? Math.max(0, steps) : 0;
  const safeGoal = Number.isFinite(goal) && goal > 0 ? goal : 1;
  return {
    completed: safeSteps >= safeGoal,
    remaining: Math.max(0, Math.ceil(safeGoal - safeSteps)),
    percentage: Math.min(100, Math.max(0, (safeSteps / safeGoal) * 100)),
  };
}
