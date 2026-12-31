import { z } from "zod";
import { insect } from "@/engine/insects";
import { Key, LinePair } from "@/product/rules";
import type { Bay, BayLine } from "@/product/types";
import { api } from "@/server/api";

/** A line for one bay. Send null to go back to the line for the whole site. */
const Change = z.object({ bay_id: z.string(), key: Key, line: LinePair.nullable() });
export const PUT = api(async ({ ws, body }) => {
  const c = await body(Change), bay = ws.data.get<Bay>("bay", c.bay_id, "That bay");
  const old = ws.data.list<BayLine>("bay_line", { where: { bay_id: bay.id, key: c.key } })[0];
  if (old) ws.data.remove("bay_line", old.id);
  if (c.line) ws.data.insert("bay_line", { bay_id: bay.id, key: c.key, ...c.line });
  ws.record("line.changed", `${bay.name}, ${insect(c.key).name}`, old ? `act at ${old.act ?? "none"}` : "same as the site", c.line ? `act at ${c.line.act ?? "none"}` : "same as the site");
}, { owner: true });
