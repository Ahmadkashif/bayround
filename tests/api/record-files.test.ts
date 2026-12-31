import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { queue } from "@/product/counter";
import { join, signUp } from "./helpers";
import { site } from "./isolation-cases";

test("a member can't delete the card picture of a checked count", async () => {
  const o = await signUp(), m = await join(o), f = new FormData();
  for (const [k, v] of Object.entries({ spot: (await site(o)).spot, read_on: "2026-02-15", stays: "false", client_id: "held-photo-abcdef" })) f.set(k, v);
  f.set("photo", new File([new Uint8Array(readFileSync("tests/photo.jpg"))], "card.jpg", { type: "image/jpeg" }));
  const url = `/api/readings/${(await o.ok("POST", "/api/readings", f)).reading.id}`;
  await queue(url.split("/").at(-1)!);
  const { reading } = await o.ok("GET", url);
  await o.ok("PATCH", url, { version: reading.version, marks: reading.marks, checked: true });
  expect((await m.call("DELETE", `/api/files/${reading.file_id}`)).status).toBe(409);
  expect((await o.get(`/api/files/${reading.file_id}`)).status).toBe(200);
}, 60_000);
