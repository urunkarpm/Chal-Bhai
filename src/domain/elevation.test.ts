import { describe, expect, it } from "vitest";
import type { WalkPoint } from "../components/walk-map";
import { profilePoints, sampleRoute, smoothElevation, summarizeElevation } from "./elevation";

const route = (count: number): WalkPoint[] =>
  Array.from({ length: count }, (_, index) => ({ latitude: index, longitude: index * 2 }));

describe("elevation route sampling", () => {
  it("keeps short routes unchanged", () => {
    expect(sampleRoute(route(3))).toEqual(route(3));
  });

  it("samples long routes evenly and respects the request limit", () => {
    const sampled = sampleRoute(route(120), 60);
    expect(sampled).toHaveLength(60);
    expect(sampled[0]).toEqual(route(120)[0]);
    expect(sampled[59]).toEqual(route(120)[119]);
  });

  it("handles a one-point sampling limit", () => {
    expect(sampleRoute(route(4), 1)).toEqual([route(4)[0]]);
  });
});

describe("elevation profile calculations", () => {
  it("smooths adjacent terrain samples", () => {
    expect(smoothElevation([10, 16, 10])).toEqual([13, 12, 13]);
  });

  it("ignores small DEM noise when calculating ascent and descent", () => {
    const result = summarizeElevation([100, 100, 110, 110, 90]);
    expect(result.highest).toBe(107);
    expect(result.lowest).toBe(100);
    expect(result.gain).toBe(7);
    expect(result.loss).toBe(7);
  });

  it("returns a safe empty result for no elevation samples", () => {
    expect(summarizeElevation([])).toEqual({
      elevations: [], gain: 0, loss: 0, highest: 0, lowest: 0,
    });
  });

  it("creates a stable chart profile for a flat route", () => {
    expect(profilePoints([10, 10])).toBe("4,42 296,42");
    expect(profilePoints([10])).toBe("");
  });
});
