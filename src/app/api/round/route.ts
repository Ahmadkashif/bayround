import { CARDS } from "@/engine/insects";
import { loadSite } from "@/product/site";
import { api } from "@/server/api";
import { zoneOf } from "@/server/zone";

/** Everything the phone needs to walk the round without a signal. */
export const GET = api(({ ws }) => {
  const site = loadSite(ws.id, 45);
  return {
    workspace: ws.id, zone: zoneOf(ws).zone,
    insects: site.insects.map((i) => ({ key: i.key, name: i.name, auto: i.auto })),
    houses: site.houses.map((h) => ({ id: h.id, name: h.name, bays: site.bays.filter((b) => b.house_id === h.id).map((b) => ({ id: b.id, name: b.name, crop: b.crop, spots: site.spots.filter((s) => s.bay_id === b.id).map((s) => {
      const last = site.readings.filter((r) => r.spot_id === s.id).at(-1);
      return { id: s.id, label: s.label, card: CARDS[s.card].name, hung: s.hung, last: last ? { id: last.id, on: last.read_on, state: last.state, problem: last.problem, counts: last.counts } : null };
    }) })) })),
  };
});
