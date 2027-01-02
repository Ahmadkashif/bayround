"use client";
import { useEffect, useRef, useState } from "react";
import type { Counts, Dot } from "@/product/types";
import { send } from "./send";

type Kind = { key: string; name: string; auto: boolean; colour: string };
type Reading = { id: string; file_id: string | null; marks: Dot[]; extra: Counts; counts: Counts; machine: Counts | null; width_mm: number | null; height_mm: number | null; version: number; state: string; note: string; read_on: string; hung: string };

/** Under this score the counter is often looking at glints on the glue, dust or another fly. Such marks are drawn with a broken ring. */
const UNSURE = 0.4;
const unsure = (m: Dot) => m.by === "m" && !m.gone && (m.s ?? 1) < UNSURE;

/** The photo with its marks. Tap an empty spot to add one, tap a mark to take it off. */
export function CardPhoto({ reading, kinds, next }: { reading: Reading; kinds: Kind[]; next: string }) {
  const [marks, setMarks] = useState(reading.marks), [extra, setExtra] = useState(reading.extra);
  const [looked, setLooked] = useState(() => new Set(Object.keys(reading.counts)));
  const [kind, setKind] = useState(kinds[0].key), [zoom, setZoom] = useState(1), [hide, setHide] = useState(false);
  const [past, setPast] = useState<{ marks: Dot[]; extra: Counts; looked: Set<string> }[]>([]);
  const [note, setNote] = useState(reading.note), [error, setError] = useState(""), [busy, setBusy] = useState(false), [said, setSaid] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), view = useRef<HTMLDivElement>(null), down = useRef<[number, number] | null>(null);
  const W = reading.width_mm!, H = reading.height_mm!;
  const [fit, setFit] = useState(600);
  const colour = Object.fromEntries(kinds.map((k) => [k.key, k.colour]));
  const count = (k: string) => marks.reduce((n, m) => n + (m.k === k && !m.gone ? 1 : 0), 0) + (extra[k] ?? 0);

  useEffect(() => {
    const el = view.current!, size = () => setFit(Math.min(el.clientWidth, (el.clientHeight * W) / H));
    size();
    const o = new ResizeObserver(size); o.observe(el);
    return () => o.disconnect();
  }, [W, H]);
  const width = Math.max(200, fit * zoom);

  useEffect(() => {
    const c = canvas.current!, px = Math.min(2, window.devicePixelRatio || 1) * (width > 2600 ? 2600 / width : 1);
    c.width = Math.round(width * px); c.height = Math.round(((width * H) / W) * px);
    const g = c.getContext("2d")!, mm = c.width / W;
    if (hide) return;
    for (const m of marks) {
      if (m.gone) continue;
      const r = Math.max(5 * px, (m.k === "mirid" ? 3.2 : 1.5) * mm);
      g.beginPath(); g.arc(m.x * mm, m.y * mm, r, 0, 7);
      g.setLineDash(unsure(m) ? [3 * px, 3 * px] : []);
      g.lineWidth = 3.5 * px; g.strokeStyle = "rgba(255,255,255,.75)"; g.stroke();
      g.lineWidth = 2 * px; g.strokeStyle = colour[m.k] ?? "#000"; g.stroke();
      g.setLineDash([]);
      if (m.by === "p") { g.beginPath(); g.arc(m.x * mm, m.y * mm, 2 * px, 0, 7); g.fillStyle = colour[m.k] ?? "#000"; g.fill(); }
    }
  });

  const keep = () => setPast((p) => [...p.slice(-49), { marks, extra, looked }]);
  function tap(e: React.PointerEvent) {
    const from = down.current; down.current = null;
    if (!from || Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 8) return; // that was a drag
    const b = canvas.current!.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H;
    const reach = Math.max((14 / b.width) * W, 0.8);
    let hit = -1, near = reach;
    if (!hide) marks.forEach((m, i) => { const d = Math.hypot(m.x - x, m.y - y); if (!m.gone && d < near) { near = d; hit = i; } });
    keep();
    const name = kinds.find((k) => k.key === (hit >= 0 ? marks[hit].k : kind))!.name;
    if (hit >= 0) { setMarks(marks.flatMap((m, i) => (i !== hit ? [m] : m.by === "m" ? [{ ...m, gone: 1 as const }] : []))); setSaid(`${name}: one mark taken off.`); }
    else { setMarks([...marks, { k: kind, x: +x.toFixed(2), y: +y.toFixed(2), by: "p" }]); setLooked(new Set([...looked, kind])); setSaid(`${name}: one mark added.`); }
  }
  function to(k: string, n: number) {
    if (!Number.isInteger(n) || n < 0) return;
    keep(); setExtra({ ...extra, [k]: (extra[k] ?? 0) + n - count(k) }); setLooked(new Set([...looked, k]));
  }
  const doubts = marks.filter(unsure).length;
  function dropUnsure() {
    keep(); setMarks(marks.map((m) => (unsure(m) ? { ...m, gone: 1 as const } : m)));
    setSaid(`${doubts} unsure ${doubts === 1 ? "mark" : "marks"} taken off.`);
  }
  function undo() {
    const p = past.at(-1); if (!p) return;
    setMarks(p.marks); setExtra(p.extra); setLooked(p.looked); setPast(past.slice(0, -1)); setSaid("Undone.");
  }
  function closer(f: number) {
    const el = view.current!, cx = (el.scrollLeft + el.clientWidth / 2) / el.scrollWidth, cy = (el.scrollTop + el.clientHeight / 2) / el.scrollHeight;
    setZoom((z) => Math.min(10, Math.max(1, z * f)));
    requestAnimationFrame(() => requestAnimationFrame(() => { el.scrollLeft = cx * el.scrollWidth - el.clientWidth / 2; el.scrollTop = cy * el.scrollHeight - el.clientHeight / 2; }));
  }
  async function save() {
    setBusy(true); setError("");
    try {
      await send(`/api/readings/${reading.id}`, { version: reading.version, marks, extra: Object.fromEntries(Object.entries(extra).filter(([, n]) => n)), looked: [...looked].filter((k) => !kinds.find((i) => i.key === k)?.auto), checked: true, note }, "PATCH");
      window.location.assign(next);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  const tall = (width * H) / W;
  return (
    <div className="desk">
      <div className="stack">
        <div className="row apart">
          <div className="row"><button type="button" onClick={() => closer(1.6)}>Zoom in</button><button type="button" onClick={() => closer(1 / 1.6)} disabled={zoom === 1}>Zoom out</button></div>
          <div className="row"><button type="button" onClick={undo} disabled={!past.length}>Undo</button><button type="button" aria-pressed={hide} onClick={() => setHide(!hide)}>{hide ? "Show marks" : "Hide marks"}</button></div>
        </div>
        <div className="view" style={{ aspectRatio: `${W} / ${H}` }} ref={view} tabIndex={0} role="group" aria-label="Photo of the card. Scroll to move. To change a count with the keyboard, use the numbers beside the photo.">
          <div style={{ width, height: tall }}>
            <img src={`/api/files/${reading.file_id}?view`} alt="The sticky card, laid flat" />
            <canvas ref={canvas} onPointerDown={(e) => { down.current = [e.clientX, e.clientY]; }} onPointerUp={tap} />
          </div>
        </div>
        <p role="status" className="hidden">{said}</p>
      </div>
      <div className="side panel">
        <h2>Tap to add or take off</h2>
        <p>Choose an insect, then tap it on the card. Tap a mark to take it off. Zoom in for small ones.</p>
        {doubts > 0 && reading.state === "check" && <div className="stack"><p><b>{doubts} {doubts === 1 ? "mark is" : "marks are"} unsure</b>, shown with a broken ring. On a shiny or dusty card, many of these are glints or dust, but some are real. On a clean card, many are real. A mark with a full ring can be false too, so look at the card either way.</p><div className="row"><button type="button" onClick={dropUnsure}>Take off unsure marks</button></div></div>}
        <fieldset><legend className="hidden">Insect to mark</legend>
          <ul className="pick">{kinds.map((k) => (
            <li key={k.key} data-on={kind === k.key}>
              <label><input type="radio" name="kind" checked={kind === k.key} onChange={() => setKind(k.key)} /><span className="swatch" style={{ "--c": k.colour } as React.CSSProperties} />{k.name}</label>
              {looked.has(k.key)
                ? <span className="count" role="group" aria-label={`${k.name} count`}>
                  <button type="button" aria-label={`One ${k.name} less`} onClick={() => to(k.key, count(k.key) - 1)} disabled={count(k.key) === 0}>−</button>
                  <input inputMode="numeric" aria-label={`${k.name} on this card`} value={count(k.key)} onChange={(e) => to(k.key, Number(e.target.value || 0))} />
                  <button type="button" aria-label={`One ${k.name} more`} onClick={() => to(k.key, count(k.key) + 1)}>+</button>
                </span>
                : <button type="button" onClick={() => { keep(); setLooked(new Set([...looked, k.key])); }}>None seen</button>}
            </li>
          ))}</ul>
        </fieldset>
        {reading.state === "check" && kinds.some((k) => k.key === "mirid" && k.auto) && <p><b>Look at each predatory bug.</b> The machine is wrong about these more often than about whiteflies, and can take another fly for one.</p>}
        {kinds.some((k) => !k.auto && !looked.has(k.key)) && <p><small>Insects you did not look for stay blank in the trend. They are not counted as 0.</small></p>}
        <div className="field"><label htmlFor="note">Note</label><input id="note" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)} /></div>
        <p role="alert">{error}</p>
        <button type="button" className="main" disabled={busy} onClick={save}>{reading.state === "checked" ? "Save changes" : "Count is right, save"}</button>
      </div>
    </div>
  );
}
