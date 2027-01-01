import { weekOf } from "@/engine/trend";
import { TaskIn } from "@/product/rules";
import type { Bay } from "@/product/types";
import { api } from "@/server/api";
import { today } from "@/server/zone";

export const POST = api(async ({ ws, body }) => {
  const t = await body(TaskIn), bay = ws.data.get<Bay>("bay", t.bay_id, "That bay");
  ws.record("task.added", bay.name, undefined, t.text);
  return { task: ws.data.insert("task", { ...t, why: "own", week: weekOf(today(ws)) }) };
});
