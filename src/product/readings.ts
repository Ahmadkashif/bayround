import { randomUUID } from "node:crypto";
import { insect, counted, INSECTS } from "../engine/insects.ts";
import { daysBetween } from "../engine/trend.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile } from "../server/files.ts";
import type { Workspace } from "../server/workspace.ts";
import { today as todayIn } from "../server/zone.ts";
import { follow, tellOwners } from "./follow.ts";
import { notAhead, sum } from "./rules.ts";
import type { Counts, Dot, ReadingRow, Spot } from "./types.ts";

export const placeOf = (spotId: string) => {
  const p = db().prepare("select h.name house, b.name bay, s.label, b.id bay_id from spot s join bay b on b.id = s.bay_id join house h on h.id = b.house_id where s.id = ?").get(spotId) as { house: string; bay: string; label: string; bay_id: string };
  return { ...p, text: `${p.house}, ${p.bay}, card ${p.label}` };
};
const say = (c: Counts) => Object.entries(c).map(([k, n]) => counted(n, k)).join(", ") || "nothing counted";
const parse = (r: ReadingRow) => ({ ...r, marks: JSON.parse(r.marks) as Dot[], extra: JSON.parse(r.extra) as Counts, counts: JSON.parse(r.counts) as Counts, machine: r.machine ? JSON.parse(r.machine) as Counts : null });
export type Reading = ReturnType<typeof parse>;
export const getReading = (ws: Workspace, id: string) => parse(ws.data.get<ReadingRow>("reading", id, "That count"));

type New = { spot: string; read_on: string; stays: boolean; client_id: string; note?: string } & ({ file_id: string } | { counts: Counts });

/** The same photo sent twice, as a phone with a bad signal does, makes one reading. */
export const sentBefore = (ws: Workspace, clientId: string) => db().prepare("select * from reading where workspace_id = ? and client_id = ?").get(ws.id, clientId) as ReadingRow | undefined;

/** Says why a reading can't be added, before a big file is stored. */
export function checkNew(ws: Workspace, spotId: string, readOn: string) {
  const spot = ws.data.get<Spot>("spot", spotId, "That card");
  if (!spot.active) throw new Oops(409, "That card was taken out of the round.");
  const today = db().prepare("select * from reading where workspace_id = ? and spot_id = ? and read_on = ? order by created_at desc").get(ws.id, spotId, readOn) as ReadingRow | undefined;
  if (today?.state === "checked") throw new Oops(409, "This card was already counted and checked on that day. Open that count to change it.", "already_counted");
  const hung = today ? today.hung : spot.hung;
  // Today is always taken: after a move to a zone further west, the day it was hung can still be to come.
  if (daysBetween(hung, readOn) < 0 && readOn !== todayIn(ws)) throw new Oops(400, `This card was hung on ${hung}. The count can't be from before that day.`);
  return { spot, today, hung };
}

export function addReading(ws: Workspace, given: New): ReadingRow {
  const { spot, today, hung } = checkNew(ws, given.spot, given.read_on);
  const typed = "counts" in given;
  const row = db().transaction(() => {
    if (today) dropRow(ws, today); // a second photo on the same day takes the place of the first
    if (!given.stays && (given.read_on >= spot.hung || given.read_on === todayIn(ws))) ws.data.update("spot", spot.id, { hung: given.read_on });
    return ws.data.insert<ReadingRow>("reading", {
      id: randomUUID(), spot_id: spot.id, hung, read_on: given.read_on, client_id: given.client_id, taken_name: ws.userName, note: given.note ?? "",
      ...(typed ? { source: "typed", state: "checked", counts: given.counts, checked_name: ws.userName, checked_at: new Date().toISOString() } : { source: "photo", state: "counting", file_id: given.file_id }),
    });
  })();
  ws.record(typed ? "count.typed" : "photo.added", placeOf(spot.id).text, undefined, typed ? say(given.counts) : undefined);
  if (typed) after(ws, spot.id, given.read_on);
  return row;
}

function dropRow(ws: Workspace, r: ReadingRow) {
  ws.data.remove("reading", r.id);
  if (r.file_id) deleteFile(ws.id, r.file_id);
}
export function removeReading(ws: Workspace, id: string) {
  const r = ws.data.get<ReadingRow>("reading", id, "That count"), spot = ws.data.get<Spot>("spot", r.spot_id);
  db().transaction(() => {
    dropRow(ws, r);
    const later = db().prepare("select 1 from reading where spot_id = ? and read_on >= ?").get(r.spot_id, r.read_on);
    if (!later && spot.hung === r.read_on) ws.data.update("spot", spot.id, { hung: r.hung });
  })();
  ws.record("count.deleted", `${placeOf(r.spot_id).text}, ${r.read_on}`, say(JSON.parse(r.counts)));
  after(ws, r.spot_id, r.read_on);
}

/** When we can't find the card, a person shows us its corners and the photo is counted again. */
export function setCorners(ws: Workspace, id: string, corners: [number, number][]) {
  const r = getReading(ws, id);
  if (r.state !== "refused" || !r.file_id) throw new Oops(409, "This photo was already counted.");
  ws.data.update("reading", id, { state: "counting", problem: null, corners, version: r.version + 1 });
  ws.record("corners.set", `${placeOf(r.spot_id).text}, ${r.read_on}`);
}

type Change = { version: number; marks?: Dot[]; extra?: Counts; counts?: Counts; looked?: string[]; checked?: boolean; read_on?: string; hung?: string; note?: string };
export function changeReading(ws: Workspace, id: string, c: Change): Reading {
  const r = getReading(ws, id);
  if (c.version !== r.version) throw new Oops(409, "Someone else changed this count since you opened it. Reload the page to see their change.", "changed_by_other");
  if (r.state === "counting") throw new Oops(409, "This photo is still being counted. Wait a moment.");
  const hung = c.hung ?? r.hung, readOn = c.read_on ?? r.read_on;
  notAhead(ws, ...(hung === r.hung ? [] : [hung]), ...(readOn === r.read_on ? [] : [readOn]));
  const moved = hung !== r.hung || readOn !== r.read_on;
  if (moved && daysBetween(hung, readOn) < 0 && readOn !== todayIn(ws)) throw new Oops(400, "The card can't be read before it was hung.");
  const set: Record<string, unknown> = { version: r.version + 1, hung, read_on: readOn };
  if (c.note !== undefined) set.note = c.note;
  let counts = r.counts;
  if (r.source === "typed") { if (c.counts) counts = c.counts; }
  else {
    const marks = c.marks ?? r.marks, extra = c.extra ?? r.extra;
    if (c.marks?.some((m) => m.x > r.width_mm! + 1 || m.y > r.height_mm! + 1)) throw new Oops(400, "A mark is outside the card.");
    // What the machine counts was looked for by the machine. The rest only if the person says so.
    const looked = c.looked ?? Object.keys(r.counts).filter((k) => !insect(k).auto);
    counts = sum(marks, extra, [...INSECTS.filter((i) => i.auto && r.machine?.[i.key] !== undefined && i.key in r.counts).map((i) => i.key), ...looked]);
    Object.assign(set, { marks, extra });
  }
  set.counts = counts;
  const was = r.state;
  if (r.state === "refused") { if (!c.checked) throw new Oops(409, "This photo could not be counted."); }
  if (c.checked === true) Object.assign(set, { state: "checked", checked_name: ws.userName, checked_at: new Date().toISOString() });
  if (c.checked === false && r.state === "checked") Object.assign(set, { state: "check", checked_name: null, checked_at: null });
  const row = db().transaction(() => {
    const spot = ws.data.get<Spot>("spot", r.spot_id);
    if (readOn !== r.read_on && spot.hung === r.read_on) ws.data.update("spot", spot.id, { hung: readOn });
    return ws.data.update<ReadingRow>("reading", id, set);
  })();
  const place = `${placeOf(r.spot_id).text}, ${readOn}`;
  if (say(counts) !== say(r.counts)) ws.record("count.changed", place, say(r.counts), say(counts));
  if (hung !== r.hung || readOn !== r.read_on) ws.record("dates.changed", place, `hung ${r.hung}, read ${r.read_on}`, `hung ${hung}, read ${readOn}`);
  if (c.checked && was !== "checked") ws.record("count.checked", place, undefined, say(counts));
  after(ws, r.spot_id, readOn);
  return parse(row);
}

function after(ws: Workspace, spotId: string, day: string) {
  void tellOwners(ws.id, follow(ws.id, placeOf(spotId).bay_id, day)).catch((e) => console.error("Message to owners failed", e));
}
