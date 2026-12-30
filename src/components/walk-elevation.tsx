import { useEffect, useRef, useState } from "react";
import type { WalkPoint } from "./walk-map";
import { profilePoints, sampleRoute, summarizeElevation, type ElevationResult } from "../domain/elevation";

export function WalkElevation({ route }: { route: WalkPoint[] }) {
  const [result, setResult] = useState<ElevationResult | null>(null);
  const [status, setStatus] = useState("Elevation appears after the route has a GPS trace.");
  const lastRequestedLength = useRef(0);

  useEffect(() => {
    if (route.length < 2 || route.length - lastRequestedLength.current < 3) return;
    const sampled = sampleRoute(route);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      lastRequestedLength.current = route.length;
      setStatus("Updating terrain profile…");
      try {
        const params = new URLSearchParams({
          latitude: sampled.map((point) => point.latitude.toFixed(5)).join(","),
          longitude: sampled.map((point) => point.longitude.toFixed(5)).join(","),
        });
        const response = await fetch("https://api.open-meteo.com/v1/elevation?" + params.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error("Elevation service unavailable");
        const data = await response.json() as { elevation?: unknown };
        if (!Array.isArray(data.elevation) || data.elevation.length < 2 || !data.elevation.every((value) => typeof value === "number" && Number.isFinite(value))) {
          throw new Error("No terrain data for this route");
        }
        setResult(summarizeElevation(data.elevation as number[]));
        setStatus("Terrain estimate · refreshed as you walk");
      } catch (error) {
        if (controller.signal.aborted) return;
        setStatus(error instanceof Error ? error.message : "Could not load elevation data.");
      }
    }, 1800);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [route]);

  return (
    <section className="walk-elevation" aria-label="Route elevation">
      <div className="elevation-heading">
        <div><p className="section-label">TERRAIN INTELLIGENCE</p><b>Elevation profile</b></div>
        <span className="elevation-source">METRES · APPROX.</span>
      </div>
      {result ? (
        <>
          <div className="elevation-current"><strong>{result.elevations[result.elevations.length - 1]} m</strong><span>EST. ELEVATION</span></div>
          <svg className="elevation-chart" viewBox="0 0 300 48" role="img" aria-label="Elevation profile for your walked route" preserveAspectRatio="none">
            <defs><linearGradient id="elevation-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#39ff88" stopOpacity=".28"/><stop offset="100%" stopColor="#39ff88" stopOpacity="0"/></linearGradient></defs>
            <polygon points={"4,46 " + profilePoints(result.elevations) + " 296,46"} fill="url(#elevation-fill)"/>
            <polyline points={profilePoints(result.elevations)} fill="none" stroke="#39ff88" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <div className="elevation-stats">
            <div><b>↑ {result.gain} m</b><span>CLIMBED</span></div>
            <div><b>↓ {result.loss} m</b><span>DESCENDED</span></div>
            <div><b>{result.highest} m</b><span>HIGH POINT</span></div>
          </div>
          <p className="elevation-range">Lowest point {result.lowest} m</p>
        </>
      ) : (
        <div className="elevation-empty"><span>⌁</span><p>{status}</p></div>
      )}
      <p className="elevation-footnote">{status}. Elevation uses 90 m terrain data; short slopes and stairs may not appear.</p>
    </section>
  );
}
