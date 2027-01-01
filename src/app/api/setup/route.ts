import { FIRST_STEPS, INSECTS } from "@/engine/insects";
import { notAhead, Setup } from "@/product/rules";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";

/** The first day: one greenhouse, its bays and cards, and the insects to follow. */
export const POST = api(async ({ ws, body }) => {
  const s = await body(Setup);
  notAhead(ws, s.hung);
  if (ws.data.count("house")) throw new Oops(409, "This workspace is already set up. Add greenhouses and bays under Cards.");
  assertRoom(ws.id, "cards", { adding: s.bays.reduce((n, b) => n + b.cards, 0) });
  db().transaction(() => {
    const house = ws.data.insert<{ id: string }>("house", { name: s.house });
    for (const b of s.bays) {
      const bay = ws.data.insert<{ id: string }>("bay", { house_id: house.id, name: b.name, crop: b.crop });
      for (let i = 1; i <= b.cards; i++) ws.data.insert("spot", { bay_id: bay.id, label: String(i), card: s.card, hung: s.hung });
    }
    for (const i of INSECTS) ws.data.insert("insect", { key: i.key, active: s.insects.includes(i.key), act: i.start?.act ?? null, look: i.start ? Math.round(i.start.act / 2) : null });
    for (const f of FIRST_STEPS) ws.data.insert("step", f);
  })();
  ws.record("site.set up", s.house);
}, { owner: true });
