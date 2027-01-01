import { placeOf } from "@/product/readings";
import { notAhead, SpotChange } from "@/product/rules";
import type { Spot } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<Spot>("spot", params.id, "That card"), given = await body(SpotChange);
  if (given.hung && given.hung !== was.hung) notAhead(ws, given.hung);
  const spot = ws.data.update<Spot>("spot", params.id, given);
  ws.record("card.changed", placeOf(spot.id).text, `${was.label}, ${was.card}, hung ${was.hung}`, `${spot.label}, ${spot.card}, hung ${spot.hung}`);
  return { spot };
});
/** Takes the card out of the round. Its past counts stay in the record. */
export const DELETE = api(({ ws, params }) => {
  const spot = ws.data.get<Spot>("spot", params.id, "That card");
  ws.data.update("spot", spot.id, { active: 0 });
  ws.record("card.taken out", placeOf(spot.id).text);
}, { owner: true });
