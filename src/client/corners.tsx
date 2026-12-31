"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { send } from "./send";

const NAMES = ["top left", "top right", "bottom right", "bottom left"];
/** Four handles on the photo, for the times we can't find the card ourselves. */
export function Corners({ id, file }: { id: string; file: string }) {
  const [at, setAt] = useState<[number, number][]>([[0.08, 0.08], [0.92, 0.08], [0.92, 0.92], [0.08, 0.92]]);
  const [error, setError] = useState(""), [busy, setBusy] = useState(false), box = useRef<HTMLDivElement>(null);
  const put = (i: number, x: number, y: number) => setAt((a) => a.map((p, k) => (k === i ? [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))] : p)));
  return (
    <div className="stack">
      <p>You can also show us the card. Drag the four handles to its corners. If a corner is outside the photo, put the handle at the edge of the photo.</p>
      <div className="corners" ref={box}>
        <img src={`/api/files/${file}?view`} alt="Your photo of the card" />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><polygon points={at.map((p) => p.join()).join(" ")} fill="none" stroke="#fff" strokeWidth="5" vectorEffect="non-scaling-stroke" /><polygon points={at.map((p) => p.join()).join(" ")} fill="none" stroke="#0b3fb3" strokeWidth="2.5" vectorEffect="non-scaling-stroke" /></svg>
        {at.map(([x, y], i) => (
          <button key={i} type="button" aria-label={`Corner ${NAMES[i]}. Move it with the arrow keys.`} style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={(e) => { if (!e.currentTarget.hasPointerCapture(e.pointerId)) return; const b = box.current!.getBoundingClientRect(); put(i, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }}
            onKeyDown={(e) => { const d = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); const s = e.shiftKey ? 0.03 : 0.005; put(i, x + d[0] * s, y + d[1] * s); } }} />
        ))}
      </div>
      <p role="alert">{error}</p>
      <div><button type="button" className="main" disabled={busy} onClick={async () => { setBusy(true); setError(""); try { await send(`/api/readings/${id}/corners`, { corners: at }, "PUT"); window.location.reload(); } catch (e) { setError((e as Error).message); setBusy(false); } }}>Count with these corners</button></div>
    </div>
  );
}
/** While a photo is being counted, look again by itself. */
export function LookAgain() {
  const router = useRouter();
  useEffect(() => { const t = setInterval(() => router.refresh(), 2000); return () => clearInterval(t); }, [router]);
  return <p role="status">This photo is being counted. The page opens the result by itself in a few seconds.</p>;
}
