import type { HistoryPoint } from "../types";

const W = 560;
const H = 260;
const PAD = { l: 34, r: 8, t: 12, b: 38 };

function label(p: HistoryPoint) {
  if (p.is_today) return "Today";
  const d = new Date(p.date + "T00:00:00");
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" });
}

/** Stacked bars: occupied (red) + free (green) = storage capacity, one bar per day. */
export function OccupancyChart({ points }: { points: HistoryPoint[] }) {
  const cap = Math.max(1, ...points.map((p) => p.occupied + p.free));
  const innerW = W - PAD.l - PAD.r;
  const innerH = H - PAD.t - PAD.b;
  const slot = innerW / Math.max(points.length, 1);
  const bw = Math.min(46, slot * 0.64);
  const y = (v: number) => PAD.t + innerH - (v / cap) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(cap * f));
  const summary = points.map((p) => `${label(p)}: ${p.occupied} occupied, ${p.free} free`).join("; ");

  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Occupied and free storage locations, last ${points.length} days. ${summary}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="tick">{t}</text>
          </g>
        ))}
        {points.map((p, i) => {
          const x = PAD.l + slot * i + (slot - bw) / 2;
          return (
            <g key={p.date} data-testid="history-bar" data-date={p.date} data-occupied={p.occupied} data-free={p.free}>
              <rect x={x} y={y(p.occupied)} width={bw} height={(p.occupied / cap) * innerH} className="bar-occ" />
              <rect x={x} y={y(p.occupied + p.free)} width={bw} height={(p.free / cap) * innerH} className="bar-free" />
              {p.occupied > 0 && <text x={x + bw / 2} y={y(p.occupied) + 15} textAnchor="middle" className="bar-num">{p.occupied}</text>}
              {p.free > 0 && <text x={x + bw / 2} y={y(p.occupied + p.free) + 15} textAnchor="middle" className="bar-num">{p.free}</text>}
              <text x={x + bw / 2} y={H - 18} textAnchor="middle" className={`tick${p.is_today ? " today" : ""}`}>{label(p)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="legend inline">
        <span><span className="swatch occupied" aria-hidden="true" /> Occupied</span>
        <span><span className="swatch free" aria-hidden="true" /> Free</span>
      </figcaption>
    </figure>
  );
}
