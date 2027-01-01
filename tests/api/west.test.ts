import { afterEach, expect, test, vi } from "vitest";
import { spotWeeks } from "@/engine/trend";
import { loadSite, weeksFor } from "@/product/site";
import type { ReadingRow, Spot } from "@/product/types";
import { db } from "@/server/db";
import { type Person, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
// It is already January 15 in Tokyo, and still January 14 in Chicago. A workspace that moves there keeps the days it saved.
const SAVED = "2027-01-15", TODAY = "2027-01-14", BEFORE = "2027-01-13";
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const move = (p: Person, zone: string) => p.ok("PUT", "/api/workspace/zone", { zone });
const answer = async (r: Response) => [r.status, r.ok ? "" : (await r.json()).error];
const EARLY = [400, `This card was hung on ${SAVED}. The count can't be from before that day.`], AHEAD = [400, "This date is in the future"], FINE = [200, ""];
const row = <T,>(table: string, id: string) => db().prepare(`select * from ${table} where id = ?`).get(id) as T;
async function start() {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await move(p, "Asia/Tokyo");
  await p.ok("POST", "/api/setup", { house: "North", card: "250x200", hung: SAVED, insects: ["whitefly"], bays: [{ name: "Bay 1", crop: "Tomato", cards: 1 }] });
  const { id: spot, bay_id: bay } = db().prepare("select id, bay_id from spot where workspace_id = ?").get(p.ws) as { id: string; bay_id: string }; let n = 0;
  const count = (read_on: string, whitefly: number, stays = false) => p.post("/api/readings", { spot, read_on, stays, counts: { whitefly }, client_id: `west-${n++}-abcdef` });
  const last = () => db().prepare("select * from reading where workspace_id = ? order by read_on desc, rowid desc").get(p.ws) as ReadingRow;
  await move(p, "America/Chicago");
  return { p, spot, count, last, weeks: () => weeksFor(loadSite(p.ws), bay, "whitefly").map((w) => [w.week, w.days, w.insects, w.perWeek]) };
}

test("after a move west, a card can be counted today, and the trend stays whole", async () => {
  const { spot, count, last, weeks, p } = await start();
  expect([await answer(await count(BEFORE, 4)), await answer(await count(SAVED, 4)), await answer(await count(TODAY, 4))]).toEqual([EARLY, AHEAD, FINE]);
  expect(last()).toMatchObject({ hung: SAVED, read_on: TODAY });
  // It counts as one day, never as less than none.
  expect(weeks()).toEqual([["2027-01-11", 1, 4, 28]]);
  // The new card went up today, so next week it is not taken for the one that was there.
  expect(row<Spot>("spot", spot).hung).toBe(TODAY);
  at("2027-01-21T20:00:00Z"); expect(await answer(await count("2027-01-21", 14))).toEqual(FINE);
  expect(weeks()).toEqual([["2027-01-11", 1, 4, 28], ["2027-01-18", 7, 14, 14]]);
  for (const page of ["/api/report?week=2027-01-14&as=pdf", "/api/report?week=2027-01-14&as=xlsx"]) expect((await p.get(page)).status).toBe(200);
});

test("after a move west, a card that stays up is still the same card", async () => {
  const { spot, count, weeks } = await start();
  expect(await answer(await count(TODAY, 4, true))).toEqual(FINE); expect(row<Spot>("spot", spot).hung).toBe(SAVED);
  at("2027-01-21T20:00:00Z"); expect(await answer(await count("2027-01-21", 11, true))).toEqual(FINE);
  expect(weeks()).toEqual([["2027-01-11", 1, 4, 28], ["2027-01-18", 7, 7, 7]]);
});

test("a count from that evening can be changed days later, and its days are checked only when they change", async () => {
  const { p, count, last } = await start(); await count(TODAY, 4); at("2027-01-20T20:00:00Z");
  const save = async (x: object) => answer(await p.call("PATCH", `/api/readings/${last().id}`, { version: last().version, ...x }));
  expect(await save({ hung: SAVED, read_on: TODAY, counts: { whitefly: 5 } })).toEqual(FINE);
  expect(await save({ hung: SAVED, read_on: BEFORE })).toEqual([400, "The card can't be read before it was hung."]);
  expect(await save({ read_on: "2027-01-21" })).toEqual(AHEAD);
  expect(await save({ hung: "2027-01-10" })).toEqual(FINE);
});

test("a card read more than two days before it was hung is still refused by the sums", () => {
  const read = (day: string) => () => spotWeeks([{ spot: "a", hung: SAVED, read: day, count: 1 }]);
  expect(read(BEFORE)).not.toThrow(); expect(read("2027-01-12")).toThrow("before it was hung");
});
