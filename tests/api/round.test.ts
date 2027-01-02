import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { countPhoto, queue } from "@/product/counter";
import { bayView, checkFirst, loadSite } from "@/product/site";
import { weekOf } from "@/engine/trend";
import { db } from "@/server/db";
import { Browser, join, type Person, signUp } from "./helpers";

const outbox = (to: string) => db().prepare("select subject, body from outbox where to_address = ?").all(to) as { subject: string; body: string }[];
/** A workspace that was made without a browser is on New York time. */
const daysAgo = (n: number) => new Date(Date.now() - n * 86400_000).toLocaleDateString("en-CA", { timeZone: "America/New_York" }), today = () => daysAgo(0);

async function setUp(cards = 4, line: { look: number | null; act: number | null } = { look: 10, act: 25 }) {
  const p = await signUp();
  await p.ok("POST", "/api/setup", { house: "North", card: "250x200", hung: daysAgo(60), insects: ["whitefly"], bays: [{ name: "Bay 1", crop: "Tomato", cards }] });
  const insect = db().prepare("select id from insect where workspace_id = ? and key = 'whitefly'").get(p.ws) as { id: string };
  await p.ok("PATCH", `/api/insects/${insect.id}`, line);
  const spots = (db().prepare("select id from spot where workspace_id = ? order by label").all(p.ws) as { id: string }[]).map((s) => s.id);
  return { p, spots };
}
let n = 0;
const type = (p: Person, spot: string, read_on: string, whitefly: number, stays = false) => p.ok("POST", "/api/readings", { spot, read_on, stays, counts: { whitefly }, client_id: `round-${n++}-abcdef` });
const tasks = (p: Person) => db().prepare("select why, text, due_on, done_at from task where workspace_id = ?").all(p.ws) as { why: string; text: string }[];

test("a bay over its line makes a task and tells the owner, once", async () => {
  const { p, spots } = await setUp();
  for (const s of spots) await type(p, s, daysAgo(7), 8);
  expect(tasks(p)).toEqual([]);
  await type(p, spots[0], today(), 60);
  expect(tasks(p)).toEqual([]); // one card of four is not a bay
  for (const s of spots.slice(1)) await type(p, s, today(), 60);
  expect(tasks(p).length).toBeGreaterThan(0);
  const mails = outbox(p.email).filter((m) => m.subject.includes("Bay 1"));
  expect(mails).toHaveLength(1);
});

test("the same upload sent twice is kept once", async () => {
  const { p, spots } = await setUp();
  const body = { spot: spots[0], read_on: today(), stays: false, counts: { whitefly: 4 }, client_id: "same-one-abcdef" };
  const a = await p.ok("POST", "/api/readings", body), b = await p.ok("POST", "/api/readings", body);
  expect(b.reading.id).toBe(a.reading.id);
  expect(db().prepare("select count(*) n from reading where workspace_id = ?").get(p.ws)).toEqual({ n: 1 });
});

test("two people correcting one count: the second is told, nothing is lost", async () => {
  const { p, spots } = await setUp();
  const { reading } = await type(p, spots[0], today(), 4), mate = await join(p);
  await mate.ok("PATCH", `/api/readings/${reading.id}`, { version: reading.version, counts: { whitefly: 9 } });
  expect((await p.call("PATCH", `/api/readings/${reading.id}`, { version: reading.version, counts: { whitefly: 5 } })).status).toBe(409);
  const row = db().prepare("select user_id, before, after from audit where workspace_id = ? order by rowid desc limit 1").get(p.ws) as { user_id: string; before: string; after: string };
  expect(row.user_id).toBe(mate.userId);
  expect([row.before, row.after].join()).toMatch(/4.*9/);
});

test("dates in the future, before the card was hung, and odd numbers are refused", async () => {
  const { p, spots } = await setUp();
  const send = (over: object) => p.post("/api/readings", { spot: spots[0], read_on: today(), stays: false, counts: { whitefly: 1 }, client_id: `bad-${n++}-abcdef`, ...over });
  for (const over of [{ read_on: daysAgo(-3) }, { read_on: daysAgo(90) }, { read_on: "2026-02-31" }, { counts: { whitefly: -1 } }, { counts: { whitefly: 1.5 } }, { counts: { whitefly: 1e9 } }, { counts: { unicorn: 1 } }])
    expect([over, (await send(over)).status]).toEqual([over, expect.toSatisfy((s: number) => s >= 400 && s < 500)]);
});

test("a scout can count but not change bays, lines or the plan", async () => {
  const { p, spots } = await setUp(), mate = await join(p);
  await type(mate, spots[0], today(), 3);
  expect((await mate.post("/api/houses", { name: "x" })).status).toBe(403);
  const id = (t: string) => (db().prepare(`select id from ${t} where workspace_id = ?`).get(p.ws) as { id: string }).id;
  expect((await mate.call("PATCH", `/api/insects/${id("insect")}`, { look: 1, act: 2 })).status).toBe(403);
  expect((await mate.call("DELETE", `/api/bays/${id("bay")}`)).status).toBe(403);
});

test("a real photo is counted, corrected, and its original is not kept", async () => {
  const { p, spots } = await setUp();
  const f = new FormData();
  for (const [k, v] of Object.entries({ spot: spots[0], read_on: today(), stays: "false", client_id: "photo-one-abcdef" })) f.set(k, v);
  f.set("photo", new File([new Uint8Array(readFileSync("tests/photo.jpg"))], "card.jpg", { type: "image/jpeg" }));
  const { reading } = await p.ok("POST", "/api/readings", f);
  await queue(reading.id);
  expect(process.env.ORT_DISABLE_TELEMETRY).toBe("1"); // the counting library reports to its maker without this
  const got = (await p.ok("GET", `/api/readings/${reading.id}`)).reading;
  expect(got.state).toBe("check");
  expect(got.marks.length).toBeGreaterThan(5);
  expect((await p.get(`/api/files/${reading.file_id}`)).status).toBe(404);
  expect(tasks(p)).toEqual([]); // nobody has checked it yet
  const marks = got.marks.slice(1);
  await p.ok("PATCH", `/api/readings/${reading.id}`, { version: got.version, marks, checked: true });
  const fixed = (await p.ok("GET", `/api/readings/${reading.id}`)).reading;
  expect(fixed.state).toBe("checked");
  expect(fixed.marks).toHaveLength(marks.length);
}, 90_000);

test("a photo with no card says so, and leaves no count", async () => {
  const { p, spots } = await setUp(), sharp = (await import("sharp")).default, f = new FormData();
  for (const [k, v] of Object.entries({ spot: spots[0], read_on: today(), stays: "false", client_id: "photo-two-abcdef" })) f.set(k, v);
  f.set("photo", new File([new Uint8Array(await sharp({ create: { width: 1600, height: 1200, channels: 3, background: "#24502c" } }).jpeg().toBuffer())], "leaf.jpg", { type: "image/jpeg" }));
  const { reading } = await p.ok("POST", "/api/readings", f);
  await queue(reading.id);
  const got = (await p.ok("GET", `/api/readings/${reading.id}`)).reading;
  expect(got.state).toBe("refused");
  expect(got.problem).toMatch(/card/i);
}, 60_000);

test("a blurred photo of a real card is refused and says why", async () => {
  const { p, spots } = await setUp(), sharp = (await import("sharp")).default, f = new FormData();
  for (const [k, v] of Object.entries({ spot: spots[0], read_on: today(), stays: "false", client_id: "photo-soft-abcdef" })) f.set(k, v);
  f.set("photo", new File([new Uint8Array(await sharp("tests/photo.jpg").blur(6).jpeg().toBuffer())], "card.jpg", { type: "image/jpeg" }));
  const { reading } = await p.ok("POST", "/api/readings", f);
  await queue(reading.id);
  const got = (await p.ok("GET", `/api/readings/${reading.id}`)).reading;
  expect(got.state).toBe("refused");
  expect(got.problem).toMatch(/sharp/);
}, 60_000);

test("the week as a PDF and a spreadsheet, and a name can't become a formula", async () => {
  const { p, spots } = await setUp();
  const bay = db().prepare("select id from bay where workspace_id = ?").get(p.ws) as { id: string };
  await p.ok("PATCH", `/api/bays/${bay.id}`, { name: '=HYPERLINK("x")', crop: "Paprika żółta" });
  for (const s of spots) await type(p, s, today(), 12);
  const pdf = Buffer.from(await (await p.get(`/api/report?week=${today()}&as=pdf`)).arrayBuffer());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  const res = await p.get(`/api/report?week=${today()}&as=xlsx`), book = Object.values(unzipSync(new Uint8Array(await res.arrayBuffer()))).map((f) => strFromU8(f)).join("");
  expect(book).toContain("HYPERLINK");
  expect(book).not.toMatch(/<f>/);
  expect((await p.get("/api/report?week=nonsense&as=pdf")).status).toBe(400);
});

test("the contact form is kept for the owner, and robots are ignored quietly", async () => {
  const b = new Browser();
  const count = () => (db().prepare("select count(*) n from outbox").get() as { n: number }).n, was = count();
  await b.ok("POST", "/api/contact", { name: "Sam", email: "sam@example.com", message: "Do you count thrips?", site: "" });
  expect(count()).toBe(was + 1);
  await b.post("/api/contact", { name: "Bot", email: "bot@example.com", message: "Buy now please", site: "http://spam.example.com" });
  expect(count()).toBe(was + 1);
});

/** Puts a machine count in place without a photo: what the counter saves, minus the picture. */
const unread = (id: string) => db().prepare("update reading set state = 'check', source = 'photo', checked_name = null where id = ?").run(id);
function first(p: Person) { const site = loadSite(p.ws), week = weekOf(site.today), view = bayView(site, site.bays[0], week); return { status: view.worst!.status, first: checkFirst(site, view, week) }; }

test("a bay that is over its line only by an unchecked count names that count", async () => {
  const { p, spots } = await setUp(5, { look: 20, act: 25 }), past = [13, 14, 16, 9, 11];
  for (const [i, s] of spots.entries()) await type(p, s, daysAgo(7), Math.round((past[i] * 53) / 7)); // 53 days on the hook
  const ids: string[] = [];
  for (const [i, n] of [66, 18, 21, 12, 14].entries()) ids.push((await type(p, spots[i], today(), n)).reading.id);
  db().prepare("delete from task where workspace_id = ?").run(p.ws);
  unread(ids[0]);
  expect(first(p)).toEqual({ status: "act", first: { id: ids[0], label: "1", read_on: today(), unchecked: 1 } });
  db().prepare("update reading set counts = ? where id = ?").run(JSON.stringify({ whitefly: 15 }), ids[0]);
  expect(first(p)).toEqual({ status: "quiet", first: null });
});

test("no count is named when the checked ones put the bay over the line, and the highest is named when most are open", async () => {
  const { p, spots } = await setUp(5), ids: string[] = [];
  for (const s of spots) await type(p, s, daysAgo(7), 8);
  for (const [i, s] of spots.entries()) ids.push((await type(p, s, today(), 40 + i)).reading.id);
  expect(first(p)).toEqual({ status: "act", first: null });
  unread(ids[0]);
  expect(first(p)).toEqual({ status: "act", first: null });
  for (const id of ids.slice(1, 4)) unread(id); // one checked card of five starts no task
  expect(first(p).first).toMatchObject({ id: ids[3], label: "4", unchecked: 4 });
});

test("a card cut off by the photo is asked for again with space around it, and a whole one counts as before", async () => {
  const sharp = (await import("sharp")).default, photo = readFileSync("tests/photo.jpg"), { width, height } = await sharp(photo).metadata();
  const whole = await countPhoto(photo, "250x200");
  expect(whole.counts).toEqual({ whitefly: 43, mirid: 3 });
  const part = await sharp(photo).extract({ left: Math.round(width * 0.3), top: 0, width: width - Math.round(width * 0.3), height }).jpeg({ quality: 95 }).toBuffer();
  await expect(countPhoto(part, "250x200")).rejects.toThrow("a little space around all four edges");
  const sample = JSON.parse(readFileSync("assets/sample/sample.json", "utf8")) as { marks: { k: string }[] }[];
  expect(sample.map((c) => c.marks.filter((m) => m.k === "whitefly").length)).toEqual([66, 27, 98]);
}, 90_000);

test("a bay that is rising only by an unchecked count names that count too", async () => {
  const { p, spots } = await setUp(5, { look: null, act: null }), ids: string[] = [];
  for (const s of spots) await type(p, s, daysAgo(7), Math.round((5 * 53) / 7)); // 53 days on the hook
  for (const n of [30, 28, 26, 25, 24]) ids.push((await type(p, spots[ids.length], today(), n)).reading.id);
  unread(ids[0]); unread(ids[1]);
  expect(first(p)).toEqual({ status: "rising", first: null }); // the checked three say so as well
  for (const id of ids.slice(2, 4)) unread(id); // now one checked card of five
  expect(first(p)).toEqual({ status: "rising", first: { id: ids[0], label: "1", read_on: today(), unchecked: 4 } });
});
