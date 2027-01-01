"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CARDS, INSECTS } from "@/engine/insects";
import { Field, Form } from "./form";
import { send } from "./send";
import { forgetPages } from "./waiting";

const CardSize = ({ id = "card", value }: { id?: string; value?: string }) => <p className="field"><label htmlFor={id}>Card size</label><select id={id} name="card" defaultValue={value ?? "250x100"}>{Object.entries(CARDS).map(([k, c]) => <option key={k} value={k}>{c.name}</option>)}</select></p>;

export function SignOut() {
  return <button type="button" onClick={async () => { await forgetPages(); await send("/api/auth/sign-out").catch(() => {}); window.location.assign("/"); }}>Sign out</button>;
}

/** The first day. Three short questions, then the site is ready. */
export function SetupForm({ today }: { today: string }) {
  const [bays, setBays] = useState([{ id: 0, name: "Bay 1" }]);
  return (
    <Form button="Set up my round" done={() => window.location.assign("/app")} action={async (_, f) => {
      const d = new FormData(f);
      await send("/api/setup", { house: d.get("house"), card: d.get("card"), hung: d.get("hung"), insects: d.getAll("insect"), bays: bays.map((b) => ({ name: d.get(`name${b.id}`), crop: d.get(`crop${b.id}`), cards: Number(d.get(`cards${b.id}`)) })) });
    }}>
      <Field label="Name of your greenhouse" name="house" maxLength={60} placeholder="North house" />
      <fieldset className="stack"><legend>Bays</legend>
        <p>A bay is any part you want to watch on its own. You can change all of this later.</p>
        {bays.map((b, i) => (
          <div key={b.id} className="row" role="group" aria-label={`Bay ${i + 1}`} style={{ alignItems: "end" }}>
            <div style={{ flex: "1 1 9rem" }}><Field label="Bay" name={`name${b.id}`} defaultValue={b.name} maxLength={60} /></div>
            <div style={{ flex: "1 1 9rem" }}><Field label="Crop" name={`crop${b.id}`} required={false} maxLength={60} placeholder="Tomato" /></div>
            <div style={{ flex: "0 1 7rem" }}><Field label="Cards" name={`cards${b.id}`} type="number" min={1} max={100} defaultValue={3} /></div>
            {bays.length > 1 && <button type="button" className="plain" aria-label={`Remove bay ${i + 1}`} onClick={() => setBays(bays.filter((x) => x !== b))}>Remove</button>}
          </div>
        ))}
        <div><button type="button" onClick={() => { const id = Math.max(...bays.map((b) => b.id)) + 1; setBays([...bays, { id, name: `Bay ${bays.length + 1}` }]); }}>Add a bay</button></div>
        <p><small>Extension services suggest about one card for every 1,000 square feet, and more near doors and vents.</small></p>
      </fieldset>
      <CardSize />
      <Field label="Day the cards were hung" name="hung" type="date" max={today} hint="The day these cards went up, not today unless they are new. We need it to work out insects per week." />
      <fieldset><legend>Insects to follow</legend>
        {INSECTS.map((i) => <label key={i.key} className="tick"><input type="checkbox" name="insect" value={i.key} defaultChecked={["whitefly", "mirid", "thrips"].includes(i.key)} />{i.name} <small>{i.auto ? "counted from the photo" : "you mark it"}</small></label>)}
      </fieldset>
    </Form>
  );
}

const useDone = () => { const r = useRouter(); return () => r.refresh(); };
export function AddHouse() { const done = useDone(); return <Form button="Add greenhouse" action={async (v, f) => { await send("/api/houses", v); f.reset(); done(); return "Added."; }}><Field label="Greenhouse" name="name" maxLength={60} /></Form>; }
export function AddBay({ house, today }: { house: string; today: string }) {
  const done = useDone();
  return <Form button="Add bay" action={async (v, f) => { await send("/api/bays", { ...v, house_id: house, cards: Number(v.cards) }); f.reset(); done(); return "Added."; }}>
    <Field label="Bay" name="name" maxLength={60} /><Field label="Crop" name="crop" required={false} maxLength={60} /><Field label="Cards" name="cards" type="number" min={0} max={100} defaultValue={3} /><CardSize id={`size-${house}`} /><Field label="Day the cards were hung" name="hung" type="date" defaultValue={today} max={today} />
  </Form>;
}
export function EditBay({ id, name, crop }: { id: string; name: string; crop: string }) { const done = useDone(); return <Form button="Save bay" action={async (v) => { await send(`/api/bays/${id}`, v, "PATCH"); done(); return "Saved."; }}><Field label="Bay" name="name" defaultValue={name} maxLength={60} /><Field label="Crop" name="crop" defaultValue={crop} required={false} maxLength={60} /></Form>; }
export function EditHouse({ id, name }: { id: string; name: string }) { const done = useDone(); return <Form button="Save name" action={async (v) => { await send(`/api/houses/${id}`, v, "PATCH"); done(); return "Saved."; }}><Field label="Greenhouse" name="name" defaultValue={name} maxLength={60} /></Form>; }
export function EditSpot({ id, label, card, hung, today }: { id: string; label: string; card: string; hung: string; today: string }) { const done = useDone(); return <Form button="Save card" action={async (v) => { await send(`/api/spots/${id}`, v, "PATCH"); done(); return "Saved."; }}><Field label="Label" name="label" defaultValue={label} maxLength={20} /><CardSize id={`size-${id}`} value={card} /><Field label="Card there now was hung on" name="hung" type="date" defaultValue={hung} max={hung > today ? hung : today} /></Form>; }

const num = (v: string) => (v.trim() === "" ? null : Number(v));
export function LineForm({ path, method = "PATCH", wrap, look, act, name }: { path: string; method?: string; /** For one bay: the bay and insect to send with the line. */ wrap?: { bay_id: string; key: string }; look: number | null; act: number | null; name: string }) {
  const done = useDone();
  return <Form button="Save lines" action={async (v) => { const line = { look: num(v.look), act: num(v.act) }; await send(path, wrap ? { ...wrap, line } : line, method); done(); return "Saved."; }}>
    <div className="row" role="group" aria-label={`${name}: insects per card per week`} style={{ alignItems: "end" }}>
      <div style={{ width: "9rem" }}><Field label="Look closer at" name="look" type="number" min={0.1} step="any" defaultValue={look ?? ""} required={false} /></div>
      <div style={{ width: "9rem" }}><Field label="Act at" name="act" type="number" min={0.1} step="any" defaultValue={act ?? ""} required={false} /></div>
    </div>
  </Form>;
}
export function AddStep({ keyName, moment }: { keyName: string; moment: string }) { const done = useDone(); return <Form button="Add step" action={async (v, f) => { await send("/api/steps", { key: keyName, moment, text: v.text, days: Number(v.days) }); f.reset(); done(); return "Added."; }}><Field label="What to do" name="text" maxLength={400} /><Field label="Within how many days" name="days" type="number" min={0} max={30} defaultValue={1} /></Form>; }
export function EditStep({ id, text, days }: { id: string; text: string; days: number }) { const done = useDone(); return <Form button="Save step" action={async (v) => { await send(`/api/steps/${id}`, { text: v.text, days: Number(v.days) }, "PATCH"); done(); return "Saved."; }}><Field label="What to do" name="text" defaultValue={text} maxLength={400} /><Field label="Within how many days" name="days" type="number" min={0} max={30} defaultValue={days} /></Form>; }
export function AddTask({ bay, today }: { bay: string; today: string }) { const done = useDone(); return <Form button="Add task" action={async (v, f) => { await send("/api/tasks", { ...v, bay_id: bay }); f.reset(); done(); return "Added."; }}><Field label="What to do" name="text" maxLength={400} /><Field label="By" name="due_on" type="date" defaultValue={today} /></Form>; }
export function TaskDone({ id, note, done: was }: { id: string; note: string; done: boolean }) {
  const done = useDone();
  if (was) return <button type="button" className="plain" onClick={async () => { await send(`/api/tasks/${id}`, { done: false }, "PATCH"); done(); }}>Open again</button>;
  return <Form button="Mark done" action={async (v) => { await send(`/api/tasks/${id}`, { done: true, note: v.note }, "PATCH"); done(); }}><Field label="What you did or found" name="note" required={false} defaultValue={note} maxLength={1000} /></Form>;
}
export function DatesForm({ id, version, hung, read_on, today }: { id: string; version: number; hung: string; read_on: string; today: string }) { return <Form button="Save days" action={async (v) => { await send(`/api/readings/${id}`, { version, ...v }, "PATCH"); window.location.reload(); }}><Field label="Card hung on" name="hung" type="date" defaultValue={hung} max={hung > today ? hung : today} /><Field label="Counted on" name="read_on" type="date" defaultValue={read_on} max={read_on > today ? read_on : today} /></Form>; }
export function TypedForm({ id, version, counts, insects }: { id: string; version: number; counts: Record<string, number>; insects: { key: string; name: string }[] }) {
  return <Form button="Save numbers" action={async (_, f) => { const d = new FormData(f); await send(`/api/readings/${id}`, { version, checked: true, counts: Object.fromEntries(insects.flatMap((i) => { const v = d.get(i.key); return v === "" || v === null ? [] : [[i.key, Number(v)]]; })) }, "PATCH"); window.location.reload(); }}>
    {insects.map((i) => <Field key={i.key} label={i.name} name={i.key} type="number" min={0} max={20000} required={false} defaultValue={counts[i.key] ?? ""} />)}
  </Form>;
}
export function ShareWeek({ week }: { week: string }) { return <Form button="Make a page to send" action={async () => { await send("/api/reports", { week }); window.location.reload(); }} />; }
export function Print() { return <button type="button" className="main" onClick={() => window.print()}>Print labels</button>; }
