import { describe, expect, it } from "vitest";
import { calculateStreak, getGoalProgress, getStepsForDate, localDateKey, withDailyTotal } from "./progress";

const date = (year: number, month: number, day: number) => new Date(year, month - 1, day, 12);

describe("daily step totals", () => {
  it("uses local calendar dates rather than UTC dates", () => {
    expect(localDateKey(date(2026, 12, 30))).toBe("2026-12-30");
  });

  it("replaces an aggregate instead of adding duplicate source totals", () => {
    const totals = withDailyTotal({}, date(2026, 12, 30), 4200);
    expect(withDailyTotal(totals, date(2026, 12, 30), 5100)["2026-12-30"]).toBe(5100);
  });

  it("normalizes missing, negative, and invalid totals", () => {
    expect(getStepsForDate({}, date(2026, 12, 30))).toBe(0);
    expect(getStepsForDate({ "2026-12-30": -3 }, date(2026, 12, 30))).toBe(0);
    expect(getStepsForDate({ "2026-12-30": Number.NaN }, date(2026, 12, 30))).toBe(0);
  });
});

describe("goal and streak calculations", () => {
  it("keeps an in-progress current day from breaking yesterday's streak", () => {
    const totals = { "2026-12-28": 6000, "2026-12-29": 6500, "2026-12-30": 1200 };
    expect(calculateStreak(totals, 6000, date(2026, 12, 30))).toBe(2);
  });

  it("includes today when today's goal is complete", () => {
    const totals = { "2026-12-28": 6000, "2026-12-29": 6500, "2026-12-30": 7000 };
    expect(calculateStreak(totals, 6000, date(2026, 12, 30))).toBe(3);
  });

  it("resets after a missed day", () => {
    const totals = { "2026-12-27": 6000, "2026-12-28": 1000, "2026-12-29": 6500 };
    expect(calculateStreak(totals, 6000, date(2026, 12, 30))).toBe(1);
  });

  it("calculates bounded progress and remaining steps", () => {
    expect(getGoalProgress(4500, 6000)).toEqual({ completed: false, remaining: 1500, percentage: 75 });
    expect(getGoalProgress(7000, 6000)).toEqual({ completed: true, remaining: 0, percentage: 100 });
  });
});
