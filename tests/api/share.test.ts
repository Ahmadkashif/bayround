import { expect, test } from "vitest";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { openShare } from "@/server/share";
import { type Person, signUp } from "./helpers";

const tokenIn = (url: string) => url.split("/s/")[1];
async function shared() {
  const p = await signUp();
  const { id } = await p.ok("POST", "/api/reports", { week: "2026-01-05" });
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "report", id, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  return { p, id, ask, token };
}
let visitor = 0;
/** Opens the link as the shared page does. Each visitor has an address of its own. */
const answer = async (token: string, from = `10.8.0.${visitor++}`) => { try { openShare(token, "report", from); return { status: 200 }; } catch (e) { return { status: (e as Oops).status }; } };
const title = (token: string) => (JSON.parse(openShare<{ body: string }>(token, "report", "10.9.9.9").row.body) as { site: string }).site;

test("a visitor without an account sees one saved week", async () => {
  const { p, token } = await shared();
  await p.ok("POST", "/api/houses", { name: "Added later" });
  expect(token).toMatch(/^[\w-]{22}$/);
  expect(title(token)).toBe("Workshop");
  // The page shows the week as it was sent, not what was added after.
  expect(openShare<{ body: string }>(token, "report", "10.9.9.7").row.body).not.toContain("Added later");
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => title(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, id, token } = await shared();
  db().prepare("delete from report where id = ? and workspace_id = ?").run(id, p.ws);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { id, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "report", id, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(title(token)).toBe("Workshop");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(title(now)).toBe("Workshop");
    expect(() => title(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("guessing addresses is limited", async () => {
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), "10.7.7.7")).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
