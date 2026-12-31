"use client";
import { useState } from "react";
type Dot = { x: number; y: number };
/** The real correction screen in small: tap a mark to take it off, tap the card to add one. */
export function TryCard({ dots, w, h }: { dots: Dot[]; w: number; h: number }) {
  const [now, setNow] = useState(dots), changed = now !== dots;
  return (
    <figure className="try">
      <div className="photo">
        <img src="/home/card.webp" alt="Part of a real yellow sticky card with whiteflies on it" width={w} height={h} fetchPriority="high" />
        <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">{now.map((d) => <g key={`${d.x} ${d.y}`} fill="none"><circle cx={d.x} cy={d.y} r="13" stroke="#fff" strokeWidth="6" /><circle cx={d.x} cy={d.y} r="13" stroke="#0b3fb3" strokeWidth="3.5" /></g>)}</svg>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect(), x = Math.round(((e.clientX - b.left) / b.width) * w), y = Math.round(((e.clientY - b.top) / b.height) * h);
          const near = now.map((d) => Math.hypot(d.x - x, d.y - y)), i = near.indexOf(Math.min(...near));
          setNow(i >= 0 && near[i] < Math.max(18, (16 * w) / b.width) ? now.filter((_, k) => k !== i) : [...now, { x, y }]);
        }} />
      </div>
      <div className="tally"><span role="status"><b>{now.length}</b> whiteflies on this piece of card</span>{changed && <button type="button" onClick={() => setNow(dots)}>Start again</button>}</div>
      <figcaption><small>These are our counter&apos;s own marks, mistakes included. Tap a mark to take it off, or tap an insect it missed. Photo: Ciampi and others, 2023, <a href="https://zenodo.org/records/7801239" style={{ color: "inherit" }}>CC BY 4.0</a>, cropped.</small></figcaption>
    </figure>
  );
}
