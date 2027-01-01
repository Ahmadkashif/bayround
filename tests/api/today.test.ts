import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { type Person, signUp } from "./helpers";

afterEach(() => { vi.useRealTimers(); });
const at = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const setUp = (p: Person, hung: string) => p.post("/api/setup", { house: "North", card: "250x200", hung, insects: ["whitefly"], bays: [{ name: "Bay 1", crop: "Tomato", cards: 2 }] });
const one = (p: Person, table: string) => (db().prepare(`select * from "${table}" where workspace_id = ? order by created_at, id limit 1`).get(p.ws) as { id: string });
let n = 0;

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14", "2027-01-15"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14", "2027-01-15"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15", "2027-01-16"]])("%s: cards and counts go by the day there", async (zone, now, day, tomorrow) => {
  at(now);
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone });
  const no = await setUp(p, tomorrow); expect([no.status, (await no.json()).error]).toEqual([400, "This date is in the future"]);
  expect((await setUp(p, day)).status).toBe(200);
  const spot = one(p, "spot").id, bay = one(p, "bay").id, house = one(p, "house").id;
  const count = (read_on: string) => p.post("/api/readings", { spot, read_on, stays: false, counts: { whitefly: 4 }, client_id: `today-${n++}-abcdef` });
  expect((await count(tomorrow)).status).toBe(400);
  const { reading } = await (await count(day)).json(); expect(reading.read_on).toBe(day);
  expect((await p.call("PATCH", `/api/readings/${reading.id}`, { version: reading.version, read_on: tomorrow })).status).toBe(400);
  expect((await p.call("PATCH", `/api/spots/${spot}`, { hung: tomorrow })).status).toBe(400); expect((await p.call("PATCH", `/api/spots/${spot}`, { hung: day })).status).toBe(200);
  const card = (hung: string) => p.post("/api/spots", { bay_id: bay, card: "250x100", hung }), more = (hung: string) => p.post("/api/bays", { house_id: house, name: "Bay 2", cards: 1, card: "250x100", hung });
  expect([(await card(tomorrow)).status, (await card(day)).status, (await more(tomorrow)).status, (await more(day)).status]).toEqual([400, 200, 400, 200]);
  // The phone works out the day itself, so it gets the zone with the round.
  expect((await p.ok("GET", "/api/round")).zone).toBe(zone);
  // The week kept for sharing says the day it was made, and the day a task was done.
  const { task } = await p.ok("POST", "/api/tasks", { bay_id: bay, text: "Look again", due_on: tomorrow }); await p.ok("PATCH", `/api/tasks/${task.id}`, { done: true, note: "" });
  await p.ok("POST", "/api/reports", { week: day });
  const { link } = await p.ok("POST", "/api/shares", { kind: "report", id: one(p, "report").id, do: "make" }); expect(link.until).toBe(new Date(Date.parse(day) + 90 * 86400_000).toISOString().slice(0, 10));
  const kept = JSON.parse((one(p, "report") as unknown as { body: string }).body); expect(kept.made).toBe(day); expect(kept.tasks[0].done).toContain(day);
});

test("a task of your own goes in the week it is there: Sunday night is not Monday yet", async () => {
  at("2027-01-11T03:00:00Z");
  const p = await signUp(); await setUp(p, "2027-01-04");
  const add = async () => (await p.ok("POST", "/api/tasks", { bay_id: one(p, "bay").id, text: "Look again", due_on: "2027-01-12" })).task.week;
  expect(await add()).toBe("2027-01-04");
  await p.ok("PUT", "/api/workspace/zone", { zone: "Asia/Tokyo" }); expect(await add()).toBe("2027-01-11");
});

test("a new zone doesn't move a day that is already saved, and its count can still be corrected", async () => {
  at("2027-01-14T20:00:00Z");
  const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone: "Asia/Tokyo" }); await setUp(p, "2027-01-15");
  const { reading } = await p.ok("POST", "/api/readings", { spot: one(p, "spot").id, read_on: "2027-01-15", stays: false, counts: { whitefly: 4 }, client_id: "moves-not-abcdef" });
  await p.ok("POST", "/api/reports", { week: "2027-01-15" });
  const saved = () => ["spot", "reading", "report"].map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(p.ws)), before = saved();
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland", "America/New_York"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
  expect((await p.ok("PATCH", `/api/readings/${reading.id}`, { version: reading.version, counts: { whitefly: 5 }, read_on: "2027-01-15", hung: reading.hung })).reading.read_on).toBe("2027-01-15");
  expect((await p.ok("PATCH", `/api/spots/${one(p, "spot").id}`, { label: "9", hung: "2027-01-15" })).spot.label).toBe("9");
});
