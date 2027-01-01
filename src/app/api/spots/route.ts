import { notAhead, SpotIn } from "@/product/rules";
import type { Bay, Spot } from "@/product/types";
import { api } from "@/server/api";
import { assertRoom } from "@/server/plans";

export const POST = api(async ({ ws, body }) => {
  const s = await body(SpotIn), bay = ws.data.get<Bay>("bay", s.bay_id, "That bay");
  notAhead(ws, s.hung);
  assertRoom(ws.id, "cards");
  const used = ws.data.list<Spot>("spot", { where: { bay_id: bay.id } }).map((x) => Number(x.label)).filter(Number.isInteger);
  const spot = ws.data.insert<Spot>("spot", { ...s, label: String(Math.max(0, ...used) + 1) });
  ws.record("card.added", `${bay.name}, card ${spot.label}`);
  return { spot };
}, { owner: true });
