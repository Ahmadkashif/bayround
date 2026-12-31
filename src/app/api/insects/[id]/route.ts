import { z } from "zod";
import { insect } from "@/engine/insects";
import { LinePair } from "@/product/rules";
import type { InsectRow } from "@/product/types";
import { api } from "@/server/api";

const Change = z.union([LinePair, z.object({ active: z.boolean() })]);
export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<InsectRow>("insect", params.id, "That insect"), row = ws.data.update<InsectRow>("insect", params.id, await body(Change));
  const say = (r: InsectRow) => `${r.active ? "followed" : "not followed"}, look closer at ${r.look ?? "none"}, act at ${r.act ?? "none"}`;
  ws.record("line.changed", insect(row.key).name, say(was), say(row));
  return { insect: row };
}, { owner: true });
