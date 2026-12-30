import type { WalkPoint } from "../components/walk-map";

export type SpeedSample = { timestamp: number; kmh: number };
export type GpsFix = WalkPoint & { timestamp: number; accuracy: number };

export function haversineMetres(a: WalkPoint, b: WalkPoint): number {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const dLat = lat2 - lat1;
  const dLon = radians(b.longitude - a.longitude);
  const value = Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function deriveSpeedKmh(previous: GpsFix, current: GpsFix): number | null {
  const elapsedSeconds = (current.timestamp - previous.timestamp) / 1000;
  if (elapsedSeconds < 1.5 || elapsedSeconds > 20) return null;
  if (previous.accuracy > 35 || current.accuracy > 35) return null;
  const metres = haversineMetres(previous, current);
  // A tiny GPS drift is treated as stationary; implausible jumps are discarded.
  if (metres < 2) return 0;
  const speed = metres / elapsedSeconds * 3.6;
  return speed <= 9 ? speed : null;
}

export function smoothSpeed(previousKmh: number | null, currentKmh: number): number {
  if (previousKmh === null) return currentKmh;
  return previousKmh * 0.65 + currentKmh * 0.35;
}

export function speedChartPoints(samples: SpeedSample[]): string {
  if (samples.length < 2) return "";
  const values = samples.map((sample) => sample.kmh);
  const max = Math.max(3, Math.ceil(Math.max(...values) / 2) * 2);
  return values.map((value, index) => {
    const x = 4 + index / (values.length - 1) * 292;
    const y = 48 - Math.min(max, value) / max * 42;
    return x + "," + y;
  }).join(" ");
}
