import { expect, test } from "vitest";
import { tUpper } from "../../src/engine/stats.ts";
import { addDays, bayWeek, climbing, compare, spotWeeks, weekOf, worstFirst, type Reading, type SpotWeek } from "../../src/engine/trend.ts";

const W0 = "2026-03-02"; // a Monday
const r = (spot: string, hung: string, read: string, count: number): Reading => ({ spot, hung, read, count });
const wk = (spot: string, n: number, perWeek: number): SpotWeek => ({ spot, week: addDays(W0, 7 * n), perWeek, days: 7, insects: perWeek });
const lines = { look: 10, act: 20 };

/** Seeded, so a failure can be repeated. */
function random(seed: number) {
  let s = seed;
  const u = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const normal = () => Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u());
  const gamma = (k: number): number => { if (k < 1) return gamma(k + 1) * (1 - u()) ** (1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { const x = normal(), v = (1 + c * x) ** 3; if (v > 0 && Math.log(1 - u()) < x * x / 2 + d - d * v + d * Math.log(v)) return d * v; } };
  const poisson = (m: number) => { if (m > 60) return Math.max(0, Math.round(m + Math.sqrt(m) * normal())); let n = 0, p = u(); const L = Math.exp(-m); while (p > L) { n++; p *= u(); } return n; };
  /** Counts more scattered than chance, as cards are. */
  return { gamma, clumped: (m: number, k: number) => poisson(gamma(k) * m / k) };
}

test("the t tail matches printed tables", () => {
  expect(tUpper(2.776, 4)).toBeCloseTo(0.025, 4);
  expect(tUpper(1.812, 10)).toBeCloseTo(0.05, 4);
  expect(tUpper(0, 3)).toBeCloseTo(0.5, 10);
  expect(tUpper(-2.776, 4)).toBeCloseTo(0.975, 4);
});

test("weeks start on Monday, across a year end", () => {
  expect(weekOf("2027-01-01")).toBe("2026-12-28");
  expect(weekOf("2026-03-08")).toBe(W0);
  expect(() => weekOf("2026-02-30")).toThrow();
});

test("ten days on the hook is brought back to a week", () => {
  expect(spotWeeks([r("a", "2026-03-02", "2026-03-12", 20)])[0].perWeek).toBeCloseTo(14);
});

test("a card left up counts only the new insects and the new days", () => {
  const w = spotWeeks([r("a", W0, "2026-03-09", 30), r("a", W0, "2026-03-16", 37)]);
  expect(w.map((x) => x.perWeek)).toEqual([30, 7]);
});

test("a lower second count on a card left up is no new insects, not a negative", () => {
  expect(spotWeeks([r("a", W0, "2026-03-09", 30), r("a", W0, "2026-03-16", 28)])[1].insects).toBe(0);
});

test("a second photo on the same day replaces the first", () => {
  const w = spotWeeks([r("a", W0, "2026-03-09", 30), r("a", W0, "2026-03-09", 33)]);
  expect(w).toHaveLength(1);
  expect(w[0].insects).toBe(33);
});

test("two cards on one spot in one week are joined by days", () => {
  const w = spotWeeks([r("a", "2026-03-06", "2026-03-10", 4), r("a", "2026-03-10", "2026-03-13", 10)]);
  expect(w).toHaveLength(1);
  expect(w[0].perWeek).toBeCloseTo(14);
});

test("bad input is refused", () => {
  expect(() => spotWeeks([r("a", "2026-03-09", W0, 1)])).toThrow("before it was hung");
  expect(() => spotWeeks([r("a", W0, "2026-03-09", -1)])).toThrow();
});

test("losing the worst card does not make a bay look better", () => {
  const past = [0, 1, 2].flatMap((n) => [wk("a", n, 4), wk("b", n, 4), wk("c", n, 60)]);
  const b = bayWeek([...past, wk("a", 3, 4), wk("b", 3, 4)], addDays(W0, 21), ["a", "b", "c"], lines);
  expect(b.missing).toEqual(["c"]);
  expect(b.level).toBeCloseTo((4 + 4 + 60) / 3);
  expect(b.status).toBe("act");
});

test("a card taken out of the bay no longer counts", () => {
  expect(bayWeek([wk("a", 0, 2), wk("old", 0, 90)], W0, ["a"], lines).level).toBe(2);
});

test("a clear rise under the line is called rising, with the weeks left", () => {
  const spots = ["a", "b", "c", "d"];
  const all = [2, 3, 4, 9].flatMap((v, n) => spots.map((s) => wk(s, n, v)));
  const b = bayWeek(all, addDays(W0, 21), spots, lines);
  expect(b.status).toBe("rising");
  expect(b.weeksToAct).toBeGreaterThanOrEqual(1);
  expect(b.weeksToAct).toBeLessThanOrEqual(3);
});

test("one hot card in a calm bay is named", () => {
  const b = bayWeek([wk("a", 0, 1), wk("b", 0, 1), wk("c", 0, 25)], W0, ["a", "b", "c"], lines);
  expect(b).toMatchObject({ status: "look", hot: ["c"] });
});

test("nobody read the bay is not the same as quiet", () => {
  const none = bayWeek([], W0, ["a"], lines), quiet = bayWeek([wk("a", 0, 0)], W0, ["a"], lines);
  expect(none).toMatchObject({ status: "none", level: null });
  expect(quiet.status).toBe("quiet");
  expect([quiet, none].sort(worstFirst)[0]).toBe(none);
});

test("one card alone never makes a trend", () => {
  expect(compare([wk("a", 1, 90)], [wk("a", 0, 1)]).change).toBe("unclear");
});

test("with no lines set, a bay is never over a line", () => {
  const none = { look: null, act: null };
  expect(bayWeek([wk("a", 0, 500)], W0, ["a"], none).status).toBe("early");
  expect(bayWeek([wk("a", 0, 0)], W0, ["a"], none).status).toBe("quiet");
});

test("steady bays give false alarms at most 1 time in 20, and a tripling is seen", () => {
  const { gamma, clumped } = random(7);
  const table: Record<string, number>[] = [];
  for (const cards of [2, 3, 5, 8]) for (const level of [1, 5, 20, 80]) for (const k of [2, 5]) {
    const share = (grow: number) => {
      let up = 0;
      for (let i = 0; i < 1500; i++) {
        const base = Array.from({ length: cards }, () => level * gamma(3) / 3);
        const week = (n: number, g: number) => base.map((m, s) => wk(String(s), n, clumped(m * g, k)));
        if (compare(week(3, grow), [0, 1, 2].flatMap((n) => week(n, 1))).change === "up") up++;
      }
      return up / 1500;
    };
    table.push({ cards, level, k, falseAlarm: share(1), x2: share(2), x3: share(3) });
  }
  if (process.env.SHOW) console.table(table);
  for (const t of table) expect(t.falseAlarm, JSON.stringify(t)).toBeLessThanOrEqual(0.05);
  expect(table.find((t) => t.cards === 5 && t.level === 20 && t.k === 5)!.x3).toBeGreaterThan(0.8);
}, 60_000);

/** A bay's weekly levels as the bay page has them, and its newest week. */
function story(weeks: number[][]) {
  const spots = weeks[0].map((_, s) => String(s)), all = weeks.flatMap((w, n) => w.map((v, s) => wk(String(s), n, v)));
  const points = weeks.map((_, n) => bayWeek(all, addDays(W0, 7 * n), spots, lines));
  return climbing(points.at(-1)!, points);
}
test("a bay that climbs every week within chance is told so, with the week it began", () => {
  // Averages 15.6, 18.8, 22, 26, 31.6 and 46.6: the cards disagree too much for the test to call it rising.
  const weeks = [[4, 6, 10, 18, 40], [5, 7, 12, 22, 48], [6, 8, 14, 24, 58], [6, 9, 15, 30, 70], [7, 10, 17, 36, 88], [5, 9, 20, 60, 139]];
  expect(weeks.map((w) => w.reduce((a, b) => a + b) / 5)).toEqual([15.6, 18.8, 22, 26, 31.6, 46.6]);
  expect(story(weeks)).toBe(W0);
});
test("no climb is claimed when it dipped, was too short, had a gap, or is more than chance", () => {
  const flat = (v: number) => [v, v, v, v];
  expect(story([[9, 9], [5, 5], [6, 6], [7, 7]])).toBeNull(); // only two rises since the dip
  expect(story([[5, 5], [6, 6], [7, 7]])).toBeNull(); // the test looks at three weeks before
  expect(story([2, 3, 4, 9].map(flat))).toBeNull(); // rising, and called that
  expect(story([5, 6, 7, 6].map(flat))).toBeNull();
  const gap = [0, 2, 3, 4].flatMap((n) => ["a", "b"].map((s) => wk(s, n, 5 + n))), points = [0, 1, 2, 3, 4].map((n) => bayWeek(gap, addDays(W0, 7 * n), ["a", "b"], lines));
  expect(climbing(points.at(-1)!, points)).toBeNull();
});
test("a sure but small climb is not put down to chance", () => {
  const spots = Array.from({ length: 300 }, (_, i) => String(i)), all = [20, 21, 22, 24].flatMap((v, n) => spots.map((s) => wk(s, n, v)));
  const points = [0, 1, 2, 3].map((n) => bayWeek(all, addDays(W0, 7 * n), spots, lines));
  expect(points.at(-1)).toMatchObject({ change: "steady", withinChance: false });
  expect(climbing(points.at(-1)!, points)).toBeNull();
});
