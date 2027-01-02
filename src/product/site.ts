/** Reads one site's bays, cards and counts, and works out its week. */
import { INSECTS, type Insect } from "../engine/insects.ts";
import { addDays, bayWeek, type BayWeek, type Lines, spotWeeks, type SpotWeek, weekOf, worstFirst } from "../engine/trend.ts";
import { db } from "../server/db.ts";
import type { Bay, BayLine, Counts, House, InsectRow, ReadingRow, Spot, Step, Task } from "./types.ts";
import { dayOf, today } from "../server/zone.ts";

const all = <T>(table: string, ws: string, order = "created_at") => db().prepare(`select * from "${table}" where workspace_id = ? order by ${order}, id`).all(ws) as T[];
/** Card 10 comes after card 9. */
export const inOrder = (a: { label?: string; name?: string }, b: { label?: string; name?: string }) => (a.label ?? a.name ?? "").localeCompare(b.label ?? b.name ?? "", "en", { numeric: true });

export type Slim = Pick<ReadingRow, "id" | "spot_id" | "hung" | "read_on" | "state" | "source" | "problem"> & { counts: Counts };
export type Site = {
  houses: House[]; bays: Bay[]; spots: Spot[]; insects: (Insect & { row: InsectRow })[]; steps: Step[]; readings: Slim[];
  /** Today where the cards hang, and the day there of a saved time. */
  today: string; dayOf: (moment: string) => string;
  lines: (bay: string, key: string) => Lines;
};

/** `back`: how many days of counts to read. */
export function loadSite(ws: string, back = 400): Site {
  const rows = new Map(all<InsectRow>("insect", ws).map((r) => [r.key, r]));
  const own = new Map(all<BayLine>("bay_line", ws).map((l) => [`${l.bay_id} ${l.key}`, l]));
  const now = today({ id: ws }), from = addDays(now, -back);
  const readings = (db().prepare("select id, spot_id, hung, read_on, state, source, problem, counts from reading where workspace_id = ? and read_on >= ? order by read_on, created_at").all(ws, from) as (Omit<Slim, "counts"> & { counts: string })[])
    .map((r) => ({ ...r, counts: JSON.parse(r.counts) as Counts }));
  return {
    houses: all<House>("house", ws).sort(inOrder), bays: all<Bay>("bay", ws).sort(inOrder),
    spots: (all<Spot>("spot", ws)).filter((s) => s.active).sort(inOrder),
    insects: INSECTS.flatMap((i) => { const row = rows.get(i.key); return row?.active ? [{ ...i, row }] : []; }),
    steps: all<Step>("step", ws), readings, today: now, dayOf: (moment) => dayOf({ id: ws }, moment),
    lines: (bay, key) => {
      const r = own.get(`${bay} ${key}`) ?? rows.get(key);
      return INSECTS.find((i) => i.key === key)?.helper ? { look: null, act: null } : { look: r?.look ?? null, act: r?.act ?? null };
    },
  };
}

const counted = (r: Slim) => r.state === "check" || r.state === "checked";

/** Insects per card per week for one bay and one insect. Cards where that insect was not looked for are left out. */
export function weeksFor(site: Site, bay: string, key: string, only = counted): SpotWeek[] {
  const spots = new Set(site.spots.filter((s) => s.bay_id === bay).map((s) => s.id));
  return spotWeeks(site.readings.filter((r) => spots.has(r.spot_id) && only(r) && r.counts[key] !== undefined).map((r) => ({ spot: r.spot_id, hung: r.hung, read: r.read_on, count: r.counts[key] })));
}

export type BayView = { bay: Bay; spots: Spot[]; insects: { insect: Insect; week: BayWeek; past: (number | null)[] }[]; worst: BayWeek | null; unchecked: number; read: number };

export function bayView(site: Site, bay: Bay, week: string, only = counted, weeks = 8): BayView {
  const spots = site.spots.filter((s) => s.bay_id === bay.id), ids = spots.map((s) => s.id);
  const now = site.readings.filter((r) => ids.includes(r.spot_id) && weekOf(r.read_on) === week && counted(r));
  const insects = site.insects.map((insect) => {
    const all = weeksFor(site, bay.id, insect.key, only), lines = site.lines(bay.id, insect.key);
    return {
      insect, week: bayWeek(all, week, ids, lines),
      past: Array.from({ length: weeks }, (_, i) => bayWeek(all, addDays(week, 7 * (i - weeks + 1)), ids, lines).level),
    };
  });
  // A pest nobody looked for must not hide the ones that were counted.
  const pests = insects.filter((i) => !i.insect.helper).map((i) => i.week).sort((a, b) => +(a.status === "none") - +(b.status === "none") || worstFirst(a, b));
  return { bay, spots, insects, worst: pests[0] ?? null, unchecked: now.filter((r) => r.state === "check").length, read: new Set(now.map((r) => r.spot_id)).size };
}

/**
 * The count to check first, when a bay is over its line or rising but the checked counts alone would not start a task
 * for that (the same rule as in follow.ts). Null for every other bay, and when the checked counts say the same.
 */
export function checkFirst(site: Site, view: BayView, week: string, key?: string): { id: string; label: string; read_on: string; unchecked: number } | null {
  const pests = view.insects.filter((i) => !i.insect.helper && (!key || i.insect.key === key)), status = pests.some((i) => i.week.status === "act") ? "act" : "rising";
  const over = pests.filter((i) => i.week.status === status), enough = status === "act" ? ["act"] : ["act", "rising"];
  if (!over.length || !view.unchecked) return null;
  const sure = bayView(site, view.bay, week, (r) => r.state === "checked").insects;
  if (over.some((o) => sure.some((i) => i.insect.key === o.insect.key && enough.includes(i.week.status) && i.week.read * 2 >= view.spots.length))) return null;
  const rate = new Map(weeksFor(site, view.bay.id, over[0].insect.key).filter((s) => s.week === week).map((s) => [s.spot, s.perWeek]));
  const open = site.readings.filter((r) => r.state === "check" && rate.has(r.spot_id) && weekOf(r.read_on) === week && over.some((o) => r.counts[o.insect.key] !== undefined))
    .sort((a, b) => rate.get(b.spot_id)! - rate.get(a.spot_id)!);
  return open.length ? { id: open[0].id, label: view.spots.find((s) => s.id === open[0].spot_id)!.label, read_on: open[0].read_on, unchecked: open.length } : null;
}

export function siteWeek(site: Site, week: string): BayView[] {
  const none = (v: BayView) => v.worst ?? { status: "none", level: null } as BayWeek;
  return site.bays.map((b) => bayView(site, b, week)).sort((a, b) => worstFirst(none(a), none(b)) || inOrder(a.bay, b.bay));
}
/** The newest week with a count, or this week. */
export const latestWeek = (site: Site) => weekOf(site.readings.filter(counted).at(-1)?.read_on ?? site.today);
export const tasksOf = (ws: string) => all<Task>("task", ws, "due_on");
