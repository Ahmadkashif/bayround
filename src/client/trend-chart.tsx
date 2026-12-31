"use client";
import { useEffect, useRef, useState } from "react";
import { date, show } from "./bits";

type P = { week: string; level: number | null; read: number };
/** One insect in one bay. A line for the weeks and the grower's two lines across it. */
export function TrendChart({ name, points, look, act }: { name: string; points: P[]; look: number | null; act: number | null }) {
  const [at, setAt] = useState<number | null>(null);
  // Drawn at the size it is shown, so the words stay readable on a phone.
  const [W, setW] = useState(640), box = useRef<HTMLElement>(null);
  useEffect(() => { const o = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width)))); o.observe(box.current!); return () => o.disconnect(); }, []);
  const every = Math.ceil(points.length / Math.min(6, Math.floor(W / 80)));
  const H = 240, L = 40, R = 60, T = 18, B = 30;
  const biggest = Math.max(4, ...points.map((p) => p.level ?? 0), act ?? 0) * 1.08;
  const unit = 10 ** Math.floor(Math.log10(biggest / 3)), step = [1, 2, 5, 10].map((k) => k * unit).find((s) => biggest / s <= 4)!;
  const x = (i: number) => L + (i / Math.max(1, points.length - 1)) * (W - L - R), y = (v: number) => H - B - (v / biggest) * (H - T - B);
  const parts: string[] = [];
  points.forEach((p, i) => { if (p.level !== null) parts.push(`${parts.length && points[i - 1]?.level !== null ? "L" : "M"}${x(i).toFixed(1)} ${y(p.level).toFixed(1)}`); });
  const last = points.findLastIndex((p) => p.level !== null), on = at ?? last;
  return (
    <figure ref={box} style={{ margin: 0 }} className="stack">
      <svg className="trend" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${name} per card per week. The table below has every number.`}
        onPointerMove={(e) => { const b = e.currentTarget.getBoundingClientRect(); setAt(Math.min(points.length - 1, Math.max(0, Math.round((((e.clientX - b.left) / b.width) * W - L) / (W - L - R) * (points.length - 1))))); }} onPointerLeave={() => setAt(null)}>
        {Array.from({ length: Math.floor(biggest / step) + 1 }, (_, i) => i * step).map((v) => <g key={v}><path d={`M${L} ${y(v)}H${W - R}`} stroke="#dbe4dc" /><text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text></g>)}
        {act !== null && <><path d={`M${L} ${y(act)}H${W - R}`} stroke="#a51d1a" strokeWidth="1.5" strokeDasharray="6 4" /><text x={W - R + 6} y={y(act) + 4}>act {show(act)}</text></>}
        {look !== null && <><path d={`M${L} ${y(look)}H${W - R}`} stroke="#8d7a00" strokeWidth="1.5" strokeDasharray="2 4" /><text x={W - R + 6} y={y(look) + 4}>look {show(look)}</text></>}
        {points.map((p, i) => (i % every === (points.length - 1) % every ? <text key={p.week} x={x(i)} y={H - 8} textAnchor="middle">{date(p.week)}</text> : null))}
        <path d={parts.join("")} fill="none" stroke="#132b1e" strokeWidth="2" strokeLinejoin="round" />
        {points.map((p, i) => p.level !== null && <circle key={p.week} cx={x(i)} cy={y(p.level)} r={i === on ? 5.5 : 4} fill={i === on ? "#132b1e" : "#ffd21a"} stroke="#132b1e" strokeWidth="2" />)}
        {on >= 0 && points[on].level !== null && <text className="now" x={x(on)} y={Math.max(13, y(points[on].level!) - 12)} textAnchor={x(on) < 90 ? "start" : W - x(on) < 90 ? "end" : "middle"}>{show(points[on].level)}{at !== null ? `, ${date(points[on].week)}, ${points[on].read} cards` : ""}</text>}
      </svg>
      <details>
        <summary>{name}: numbers for each week</summary>
        <div className="table"><table><thead><tr><th scope="col">Week of</th><th scope="col" className="num">Per card</th><th scope="col" className="num">Cards counted</th></tr></thead>
          <tbody>{points.map((p) => <tr key={p.week}><td>{date(p.week, true)}</td><td className="num">{show(p.level)}</td><td className="num">{p.read}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
