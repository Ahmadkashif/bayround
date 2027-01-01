import { readFileSync } from "node:fs";
import { strFromU8, unzipSync } from "fflate";
import { expect, test } from "vitest";
import { queue } from "@/product/counter";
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
