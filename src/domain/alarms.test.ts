import { describe, expect, it } from "vitest";
import { nextAlarmId, normalizeAlarmIds } from "./alarms";

describe("native alarm identifiers", () => {
  it("migrates timestamp IDs and duplicate IDs into the supported range", () => {
    const result = normalizeAlarmIds([{ id: 1730000000000 }, { id: 2 }, { id: 2 }, { id: -1 }]);
    expect(result.map(({ id }) => id)).toEqual([1, 2, 3, 4]);
  });

  it("preserves valid unique IDs", () => {
    expect(normalizeAlarmIds([{ id: 4 }, { id: 9 }]).map(({ id }) => id)).toEqual([4, 9]);
  });

  it("allocates the first available positive ID", () => {
    expect(nextAlarmId([{ id: 1 }, { id: 2 }, { id: 4 }])).toBe(3);
  });
});
