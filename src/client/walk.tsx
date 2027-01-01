"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { date } from "./bits";
import { drop, forgetPages, lighter, list, put, type Waiting } from "./waiting";

type Last = { id: string; on: string; state: string; problem: string | null; counts: Record<string, number> } | null;
type Spot = { id: string; label: string; card: string; hung: string; last: Last };
type Round = { workspace: string; /** Missing in a copy kept from before. */ zone?: string; insects: { key: string; name: string; auto: boolean }[]; houses: { id: string; name: string; bays: { id: string; name: string; crop: string; spots: Spot[] }[] }[] };
/** Today where the cards hang. Worked out on the phone, because it may have no signal. */
const todayIn = (zone?: string) => new Date().toLocaleDateString("en-CA", { timeZone: zone });

export function Walk() {
  const [round, setRound] = useState<Round | null>(null), [bay, setBay] = useState(""), [waiting, setWaiting] = useState<Waiting[]>([]);
  const [online, setOnline] = useState(true), [stays, setStays] = useState(false), [picked, setPicked] = useState(""), [error, setError] = useState(""), [typing, setTyping] = useState("");
  const today = todayIn(round?.zone), day = picked || today;
  const sending = useRef(false), scanned = useRef(""), first = useRef("");

  const load = useCallback(async () => {
    try {
      const r = await fetch("/api/round");
      if (r.status === 401) { await forgetPages(); window.location.assign("/sign-in"); return null; }
      if (!r.ok) throw new Error();
      const got = (await r.json()) as Round;
      setRound(got); setOnline(true);
      try { localStorage.setItem("round", JSON.stringify(got)); } catch { /* full or off: only the offline copy is missing */ }
      return got;
    } catch { setOnline(false); return null; }
  }, []);

  const push = useCallback(async (workspace: string) => {
    if (sending.current) return;
    sending.current = true;
    try {
      let sent = false;
      for (const w of await list(workspace)) {
        if (w.error) continue;
        let res: Response;
        try {
          if (w.photo) {
            const f = new FormData();
            f.set("photo", new File([w.photo], "card.jpg", { type: w.photo.type })); f.set("spot", w.spot); f.set("read_on", w.read_on); f.set("stays", String(w.stays)); f.set("client_id", w.id);
            res = await fetch("/api/readings", { method: "POST", body: f });
          } else res = await fetch("/api/readings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ spot: w.spot, read_on: w.read_on, stays: w.stays, counts: w.counts, client_id: w.id }) });
        } catch { setOnline(false); break; }
        setOnline(true);
        if (res.ok) { await res.text(); await drop(w.id); sent = true; }
        // Busy or signed out: keep it and try again later. Anything else needs the person.
        else if (res.status === 401 || res.status === 429 || res.status >= 500) break;
        else await put({ ...w, error: (await res.json().catch(() => null))?.error ?? "This could not be sent." });
      }
      setWaiting(await list(workspace));
      if (sent) await load();
    } catch { setError("This browser can't keep photos while you are offline. Stay connected, or leave private browsing."); } finally { sending.current = false; }
  }, [load]);

  useEffect(() => {
    try { const old = localStorage.getItem("round"); if (old) setRound(JSON.parse(old)); } catch { /* start empty */ }
    scanned.current = new URLSearchParams(window.location.search).get("spot") ?? "";
    void load().then((r) => { if (r) void push(r.workspace); });
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, [load, push]);
  const workspace = round?.workspace, counting = round?.houses.some((h) => h.bays.some((b) => b.spots.some((s) => s.last?.state === "counting")));
  useEffect(() => {
    if (!workspace) return;
    void list(workspace).then(setWaiting).catch(() => {});
    const again = () => void push(workspace);
    window.addEventListener("online", again);
    const t = setInterval(again, 15_000);
    return () => { window.removeEventListener("online", again); clearInterval(t); };
  }, [workspace, push]);
  useEffect(() => { if (!counting) return; const t = setInterval(load, 2500); return () => clearInterval(t); }, [counting, load]);

  const bays = round?.houses.flatMap((h) => h.bays.filter((b) => b.spots.length).map((b) => ({ ...b, house: h.name }))) ?? [];
  const from = bays.find((b) => b.spots.some((s) => s.id === scanned.current));
  const done = (s: Spot) => waiting.some((w) => w.spot === s.id && w.read_on === day && !w.error) || (s.last?.on === day && s.last.state !== "refused");
  // Opens at the first bay with cards left to do, and stays there while you work.
  if (!first.current && bays.length) first.current = (bays.find((b) => b.spots.some((s) => !done(s))) ?? bays[0]).id;
  const here = bays.find((b) => b.id === bay) ?? from ?? bays.find((b) => b.id === first.current) ?? bays[0];
  useEffect(() => { if (from && scanned.current) document.getElementById(`spot-${scanned.current}`)?.scrollIntoView({ block: "center" }); }, [from]);

  async function add(spot: string, what: { photo: Blob } | { counts: Record<string, number> }) {
    if (!workspace) return;
    setError("");
    try {
      const w: Waiting = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`, workspace, spot, read_on: day, stays, ...what };
      for (const old of await list(workspace)) if (old.spot === spot && old.read_on === day) await drop(old.id);
      await put(w); setWaiting(await list(workspace)); setTyping("");
      void push(workspace);
    } catch { setError("This photo could not be kept on the phone. Free some space and try again."); }
  }

  if (!round) return <p role="status">{online ? "Getting your round." : "You are offline and this phone has no copy of your round yet. Open this page once with a signal."}</p>;
  if (!here) return <p>No cards yet. <Link href="/app/cards">Add your bays and cards</Link></p>;
  const next = here.spots.find((s) => !done(s)), check = bays.flatMap((b) => b.spots).filter((s) => s.last?.state === "check").length;
  const at = bays.indexOf(here);
  return (
    <div className="stack">
      {!online && <p role="status" className="panel"><b>No signal.</b> Carry on. Photos stay on this phone and go up when the signal is back.</p>}
      {waiting.filter((w) => !w.error).length > 0 && <p role="status">{waiting.filter((w) => !w.error).length} waiting to go up from this phone.</p>}
      <p role="alert">{error}</p>
      <div className="row">
        <div className="field" style={{ maxWidth: "22rem" }}><label htmlFor="bay">Bay</label>
          <select id="bay" value={here.id} onChange={(e) => { scanned.current = ""; setBay(e.target.value); }}>{bays.map((b) => <option key={b.id} value={b.id}>{b.house}, {b.name} ({b.spots.filter(done).length} of {b.spots.length})</option>)}</select></div>
        <div className="field" style={{ maxWidth: "12rem" }}><label htmlFor="day">Counted on</label><input id="day" type="date" value={day} max={today} onChange={(e) => setPicked(e.target.value === today ? "" : e.target.value)} /></div>
      </div>
      <label className="tick"><input type="checkbox" checked={stays} onChange={(e) => setStays(e.target.checked)} />I am leaving the cards up this time. Leave this off when you hang a fresh card.</label>
      <ul className="stack">
        {here.spots.map((s) => {
          const w = waiting.find((x) => x.spot === s.id && x.read_on === day), l = s.last, now = l?.on === day ? l : null;
          return (
            <li key={s.id} id={`spot-${s.id}`} className={`stop ${s === next ? "next" : ""}`}>
              <div className="row apart"><h2>Card {s.label}</h2><small>{l ? `last counted ${date(l.on)}` : `hung ${date(s.hung)}`}</small></div>
              {w?.error ? <><p role="alert">{w.error}</p><button type="button" onClick={async () => { await drop(w.id); setWaiting(await list(workspace!)); }}>Remove and start again</button></>
                : w ? <p role="status">Kept on this phone. Goes up when there is a signal.</p>
                  : now?.state === "counting" ? <p role="status">Counting. You can go on to the next card.</p>
                    : now?.state === "check" ? <p><b>{round.insects.filter((i) => now.counts[i.key] !== undefined).map((i) => `${i.name}: ${now.counts[i.key]}`).join(", ")}</b> by machine. <Link href={`/app/counts/${now.id}`}>Check it</Link></p>
                      : now?.state === "checked" ? <p>Counted and checked. <Link href={`/app/counts/${now.id}`}>Open the count</Link></p>
                        : now?.state === "refused" ? <p role="alert">{now.problem} <Link href={`/app/counts/${now.id}`}>Show us the card</Link></p> : null}
              {!w && (!now || now.state === "refused") && <>
                <div className="row">
                  <label className="shoot">Take photo<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label={`Take photo of card ${s.label}`} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) await add(s.id, { photo: await lighter(f).catch(() => f) }); }} /></label>
                  <label className="shoot second">Choose photo<input type="file" accept="image/jpeg,image/png,image/webp" aria-label={`Choose a photo of card ${s.label}`} onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) await add(s.id, { photo: await lighter(f).catch(() => f) }); }} /></label>
                  <button type="button" className="plain" aria-expanded={typing === s.id} onClick={() => setTyping(typing === s.id ? "" : s.id)}>Type the numbers</button>
                </div>
                {typing === s.id && <form onSubmit={(e) => { e.preventDefault(); const c = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== "").map(([k, v]) => [k, Number(v)])); if (Object.keys(c).length) void add(s.id, { counts: c }); else setError("Type at least one number."); }}>
                  <div className="row">{round.insects.map((i) => <div className="field" style={{ maxWidth: "11rem" }} key={i.key}><label htmlFor={`${s.id}-${i.key}`}>{i.name}</label><input id={`${s.id}-${i.key}`} name={i.key} type="number" min="0" max="20000" step="1" inputMode="numeric" /></div>)}</div>
                  <p><small>Leave an insect empty if you did not look for it.</small></p>
                  <button type="submit">Save numbers</button>
                </form>}
              </>}
            </li>
          );
        })}
      </ul>
      <div className="row">
        {at < bays.length - 1 && <button type="button" className="main" onClick={() => { scanned.current = ""; setBay(bays[at + 1].id); window.scrollTo({ top: 0 }); }}>Next bay: {bays[at + 1].name}</button>}
        {check > 0 && <Link className="button" href="/app/counts">{`Check ${check} ${check === 1 ? "count" : "counts"}`}</Link>}
      </div>
    </div>
  );
}
