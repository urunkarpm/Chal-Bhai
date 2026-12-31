import { describe, expect, it } from "vitest";
import { deriveSpeedKmh, haversineMetres, smoothSpeed, speedChartPoints, type GpsFix } from "./speed";

const fix = (latitude: number, longitude: number, timestamp: number, accuracy = 5): GpsFix =>
  ({ latitude, longitude, timestamp, accuracy });

describe("GPS speed calculations", () => {
  it("calculates distance between GPS fixes", () => {
    expect(haversineMetres({ latitude: 0, longitude: 0 }, { latitude: 0, longitude: 0.001 })).toBeGreaterThan(110);
  });

  it("derives a walking speed from reliable fixes", () => {
    const previous = fix(19, 72, 1000);
    const current = fix(19, 72.00005, 6000);
    expect(deriveSpeedKmh(previous, current)).toBeGreaterThan(3);
    expect(deriveSpeedKmh(previous, current)).toBeLessThan(5);
  });

  it("rejects stale, inaccurate and implausible GPS fixes", () => {
    expect(deriveSpeedKmh(fix(19,72,1000), fix(19,72.0001,25000))).toBeNull();
    expect(deriveSpeedKmh(fix(19,72,1000,70), fix(19,72.0001,6000))).toBeNull();
    expect(deriveSpeedKmh(fix(19,72,1000), fix(19,72.001,3000))).toBeNull();
  });

  it("treats tiny GPS drift as stationary and smooths speed changes", () => {
    expect(deriveSpeedKmh(fix(19,72,1000), fix(19,72.000001,6000))).toBe(0);
    expect(smoothSpeed(4, 6)).toBeCloseTo(4.7, 10);
    expect(smoothSpeed(null, 3)).toBe(3);
  });

  it("creates a stable chart line for speed samples", () => {
    expect(speedChartPoints([{timestamp:1,kmh:2},{timestamp:2,kmh:4}])).toBe("4,27 296,6");
    expect(speedChartPoints([{timestamp:1,kmh:2}])).toBe("");
  });
});
