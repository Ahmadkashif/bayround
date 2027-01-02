/**
 * From card counts to one honest answer per bay per week.
 * No web code here. Dates are plain "YYYY-MM-DD" days.
 */
import { mean, tUpper } from "./stats.ts";

export type Reading = {
  /** The place where a card hangs, not the piece of card. */
  spot: string;
  /** Day this piece of card was hung. The same day on two readings means the card was left up. */
  hung: string;
  read: string;
  count: number;
};
export type SpotWeek = { spot: string; week: string; perWeek: number; days: number; insects: number };
export type Change = "up" | "down" | "steady" | "unclear";
export type Compared = { change: Change; ratio: number | null; cards: number; chance: number | null };
export type Lines = { look: number | null; act: number | null };
export type Status = "act" | "rising" | "look" | "early" | "quiet" | "none";
export type BayWeek = {
  week: string;
  status: Status;
  /** Insects per card per week. Null when no card was read. */
  level: number | null;
  read: number;
  missing: string[];
  change: Change;
  ratio: number | null;
  /** True when the test itself says chance can explain the change. Steady can also mean a sure but small change. */
  withinChance: boolean;
  /** Single cards at or over the act line while the bay as a whole is under it. */
  hot: string[];
  /** Whole weeks until the act line at this pace. Only when rising. */
  weeksToAct: number | null;
};

const DAY = 86_400_000;
/** After a move to a time zone further west, a card that was hung "today" can be read up to two days "before" that. */
const ZONES_APART = 2;
const at = (d: string) => {
  const t = Date.parse(`${d}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(d) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== d) throw new Error(`Not a date: ${d}`);
  return t;
};
export const daysBetween = (a: string, b: string) => Math.round((at(b) - at(a)) / DAY);
export const addDays = (d: string, n: number) => new Date(at(d) + n * DAY).toISOString().slice(0, 10);
/** The Monday of the week a day falls in. */
export const weekOf = (d: string) => addDays(d, -((new Date(at(d)).getUTCDay() + 6) % 7));

/**
 * New insects per card per week. A card left up is counted again in full by the camera,
 * so what was already on it at the last reading is taken off.
 */
export function spotWeeks(readings: Reading[]): SpotWeek[] {
  const last = new Map<string, Reading>();
  const out = new Map<string, SpotWeek>();
  for (const r of [...readings].sort((a, b) => a.read.localeCompare(b.read))) {
    if (!Number.isInteger(r.count) || r.count < 0) throw new Error("A count must be a whole number, 0 or more");
    if (daysBetween(r.hung, r.read) < -ZONES_APART) throw new Error("A card can't be read before it was hung");
    const before = last.get(r.spot);
    const leftUp = before?.hung === r.hung;
    const week = weekOf(r.read), key = `${r.spot}\n${week}`;
    last.set(r.spot, r);
    // Read on the day it was hung, or before it after a move west, counts as one day, so nothing is divided by zero.
    const days = leftUp ? daysBetween(before.read, r.read) : Math.max(1, daysBetween(r.hung, r.read));
    const insects = leftUp ? Math.max(0, r.count - before.count) : r.count;
    const same = out.get(key);
    if (leftUp && days === 0) {
      // A second photo of the same card on the same day replaces the first.
      if (same) { same.insects += r.count - before.count; same.perWeek = (same.insects / same.days) * 7; }
      continue;
    }
    const s = same ?? { spot: r.spot, week, days: 0, insects: 0, perWeek: 0 };
    s.days += days;
    s.insects += insects;
    s.perWeek = (s.insects / s.days) * 7;
    out.set(key, s);
  }
  return [...out.values()];
}

/** How many earlier weeks a week is compared with. */
export const LOOK_BACK = 3;
const ALPHA = 0.025;
/** A change must also be big enough to matter: a third, and one insect a card. */
const RATIO = 4 / 3, STEP = 1;
/**
 * Catches are more scattered than pure chance, and more so when they are high. Two or three cards can't show
 * their own scatter, so we start from a cautious guess (a "size" of 3) that counts as much as PRIOR_DF more cards.
 */
const SIZE = 3, PRIOR_DF = 4;

const root = (perWeek: number) => Math.sqrt(perWeek + 0.375);

/** Compares each card with itself, so a card that always catches more can't fake a change. */
export function compare(now: SpotWeek[], before: SpotWeek[]): Compared {
  const past = Map.groupBy(before, (s) => s.spot);
  const pairs = now.filter((s) => past.has(s.spot)).map((s) => {
    const p = past.get(s.spot)!;
    const days = p.reduce((n, x) => n + x.days, 0);
    const was = (p.reduce((n, x) => n + x.insects, 0) / days) * 7;
    return { is: s.perWeek, was, diff: root(s.perWeek) - root(was), chance: (7 / s.days + 7 / days) / 4, scatter: ((s.perWeek + was) / 2) * (1 + 1 / p.length) / (4 * SIZE) };
  });
  const n = pairs.length;
  if (!n) return { change: "unclear", ratio: null, cards: 0, chance: null };
  const is = mean(pairs.map((p) => p.is)), was = mean(pairs.map((p) => p.was));
  const ratio = was > 0 ? is / was : null;
  if (n === 1) return { change: "unclear", ratio, cards: 1, chance: null };
  const d = mean(pairs.map((p) => p.diff));
  const floor = mean(pairs.map((p) => p.chance));
  const guess = floor + mean(pairs.map((p) => p.scatter));
  const seen = pairs.reduce((s, p) => s + (p.diff - d) ** 2, 0);
  const df = n - 1 + PRIOR_DF;
  const spread = Math.max(floor, (seen + PRIOR_DF * guess) / df);
  const chance = tUpper(Math.abs(d) / Math.sqrt(spread / n), df);
  const matters = Math.abs(is - was) >= STEP && (d > 0 ? is >= was * RATIO : was >= is * RATIO);
  return { change: chance < ALPHA && matters ? (d > 0 ? "up" : "down") : "steady", ratio, cards: n, chance };
}

/**
 * One bay, one insect, one week. `spots` are the cards that should hang there now.
 * A missing card is filled in from its own past, so losing the worst card doesn't make a bay look better.
 */
export function bayWeek(all: SpotWeek[], week: string, spots: string[], lines: Lines): BayWeek {
  const here = all.filter((s) => spots.includes(s.spot));
  const now = here.filter((s) => s.week === week);
  const from = addDays(week, -7 * LOOK_BACK);
  const before = here.filter((s) => s.week >= from && s.week < week);
  const missing = spots.filter((s) => !now.some((x) => x.spot === s));
  if (!now.length) return { week, status: "none", level: null, read: 0, missing, change: "unclear", ratio: null, withinChance: false, hot: [], weeksToAct: null };
  const c = compare(now, before);
  const pace = c.ratio === null ? 1 : Math.min(3, Math.max(1 / 3, c.ratio));
  const filled = missing.flatMap((spot) => {
    const past = before.filter((s) => s.spot === spot);
    return past.length ? [mean(past.map((s) => s.perWeek)) * pace] : [];
  });
  const level = mean([...now.map((s) => s.perWeek), ...filled]);
  const over = (line: number | null) => line !== null && level >= line;
  const hot = lines.act !== null && !over(lines.act) ? now.filter((s) => s.perWeek >= lines.act!).map((s) => s.spot) : [];
  // Without a line and without a past to compare with, a high count must not pass for a calm bay.
  const early = lines.act === null && lines.look === null && c.change === "unclear" && level > 0;
  const status: Status = over(lines.act) ? "act" : c.change === "up" ? "rising" : over(lines.look) || hot.length ? "look" : early ? "early" : "quiet";
  // The past weeks are on average (LOOK_BACK + 1) / 2 weeks old, so the weekly pace is that root of the ratio.
  const ages = before.map((s) => daysBetween(s.week, week) / 7);
  const weekly = c.ratio !== null && ages.length ? c.ratio ** (1 / mean(ages)) : null;
  const weeks = status === "rising" && lines.act !== null && weekly !== null && weekly > 1 ? Math.ceil(Math.log(lines.act / level) / Math.log(weekly)) : null;
  return { week, status, level, read: now.length, missing, change: c.change, ratio: c.ratio, withinChance: c.chance !== null && c.chance >= ALPHA, hot, weeksToAct: weeks !== null && weeks <= 6 ? Math.max(1, weeks) : null };
}

/**
 * The week from which the average went up every single week until now, if the test still calls that chance.
 * Needs all the weeks the test looks at. Only for words on the screen: it changes no status.
 */
export function climbing(now: BayWeek, points: { week: string; level: number | null }[]): string | null {
  if (now.change !== "steady" || !now.withinChance) return null;
  let i = points.findIndex((p) => p.week === now.week);
  const last = i;
  while (i > 0 && points[i].level !== null && points[i - 1].level !== null && points[i - 1].level! < points[i].level!) i--;
  return last - i >= LOOK_BACK ? points[i].week : null;
}

const RANK: Record<Status, number> = { act: 0, rising: 1, look: 2, early: 3, none: 4, quiet: 5 };
/** Worst first. A bay nobody read comes before a quiet one, because we don't know. */
export const worstFirst = (a: BayWeek, b: BayWeek) => RANK[a.status] - RANK[b.status] || (b.level ?? 0) - (a.level ?? 0);
