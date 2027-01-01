import { BayIn, notAhead } from "@/product/rules";
import type { Bay } from "@/product/types";
import { api } from "@/server/api";
import { db } from "@/server/db";
import { assertRoom } from "@/server/plans";

export const POST = api(async ({ ws, body }) => {
  const { cards, card, hung, ...b } = await body(BayIn);
  notAhead(ws, hung);
  ws.data.get("house", b.house_id, "That greenhouse");
  assertRoom(ws.id, "cards", { adding: cards });
  const bay = db().transaction(() => {
    const made = ws.data.insert<Bay>("bay", b);
    for (let i = 1; i <= cards; i++) ws.data.insert("spot", { bay_id: made.id, label: String(i), card, hung });
    return made;
  })();
  ws.record("bay.added", bay.name, undefined, `${cards} cards`);
  return { bay };
}, { owner: true });
