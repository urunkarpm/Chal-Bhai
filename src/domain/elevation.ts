import type { WalkPoint } from "../components/walk-map";

export type ElevationResult = {
  elevations: number[];
  gain: number;
  loss: number;
  highest: number;
  lowest: number;
};

export function sampleRoute(points: WalkPoint[], limit = 60): WalkPoint[] {
  if (points.length <= limit) return points;
  if (limit < 2) return points.length ? [points[0]] : [];
  return Array.from({ length: limit }, (_, index) =>
    points[Math.round(index * (points.length - 1) / (limit - 1))]
  );
}

export function smoothElevation(values: number[]): number[] {
  return values.map((_, index) => {
    const window = values.slice(Math.max(0, index - 1), Math.min(values.length, index + 2));
    return window.reduce((sum, item) => sum + item, 0) / window.length;
  });
}

export function summarizeElevation(raw: number[]): ElevationResult {
  if (raw.length === 0) {
    return { elevations: [], gain: 0, loss: 0, highest: 0, lowest: 0 };
  }
  const elevations = smoothElevation(raw);
  let gain = 0;
  let loss = 0;
  for (let index = 1; index < elevations.length; index += 1) {
    const delta = elevations[index] - elevations[index - 1];
    // Ignore small DEM fluctuations; 90m terrain data is not survey-grade.
    if (delta >= 3) gain += delta;
    else if (delta <= -3) loss += Math.abs(delta);
  }
  return {
    elevations,
    gain: Math.round(gain),
    loss: Math.round(loss),
    highest: Math.round(Math.max(...elevations)),
    lowest: Math.round(Math.min(...elevations)),
  };
}

export function profilePoints(values: number[]): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(1, max - min);
  return values.map((value, index) => {
    const x = 4 + (index / (values.length - 1)) * 292;
    const y = 42 - ((value - min) / span) * 34;
    return x + "," + y;
  }).join(" ");
}
