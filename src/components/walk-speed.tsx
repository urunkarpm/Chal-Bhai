import { speedChartPoints, type SpeedSample } from "../domain/speed";

function formatSpeed(value: number): string {
  return value.toFixed(1);
}

export function WalkSpeed({ samples }: { samples: SpeedSample[] }) {
  const visible = samples.slice(-40);
  const current = samples[samples.length - 1]?.kmh ?? 0;
  const average = samples.length
    ? samples.reduce((total, sample) => total + sample.kmh, 0) / samples.length
    : 0;
  const peak = samples.reduce((maximum, sample) => Math.max(maximum, sample.kmh), 0);
  const line = speedChartPoints(visible);
  const area = line ? "4,48 " + line + " 296,48" : "";

  return (
    <section className="walk-speed" aria-label="Walking speed">
      <div className="speed-heading">
        <div><p className="section-label">PACE TRACKER</p><b>Speed over time</b></div>
        <span className="speed-unit">KM/H</span>
      </div>
      {samples.length >= 2 ? (
        <>
          <div className="speed-current"><strong>{formatSpeed(current)}</strong><span>KM/H · CURRENT</span></div>
          <svg className="speed-chart" viewBox="0 0 300 54" role="img" aria-label={`Walking speed graph. Current ${formatSpeed(current)} kilometres per hour, average ${formatSpeed(average)} kilometres per hour, peak ${formatSpeed(peak)} kilometres per hour.`} preserveAspectRatio="none">
            <defs><linearGradient id="speed-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#39ff88" stopOpacity=".25"/><stop offset="100%" stopColor="#39ff88" stopOpacity="0"/></linearGradient></defs>
            <path d="M4 6H296 M4 27H296 M4 48H296" fill="none" stroke="#ffffff12" strokeDasharray="3 5"/>
            <polygon points={area} fill="url(#speed-fill)"/>
            <polyline points={line} fill="none" stroke="#39ff88" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="296" cy={48 - Math.min(9, current) / Math.max(3, Math.ceil(Math.max(...visible.map((sample) => sample.kmh)) / 2) * 2) * 42} r="3" fill="#39ff88" stroke="#102019" strokeWidth="1.5"/>
          </svg>
          <div className="speed-stats">
            <div><b>{formatSpeed(average)} <small>km/h</small></b><span>AVERAGE</span></div>
            <div><b>{formatSpeed(peak)} <small>km/h</small></b><span>TOP SPEED</span></div>
          </div>
        </>
      ) : (
        <div className="speed-empty"><span>⌁</span><p>{samples.length ? "Collecting more GPS points for your speed graph…" : "Speed graph appears when GPS has a reliable signal."}</p></div>
      )}
      <p className="speed-footnote">Estimated from GPS movement, smoothed to reduce location noise. Pausing or weak GPS may leave gaps.</p>
    </section>
  );
}
