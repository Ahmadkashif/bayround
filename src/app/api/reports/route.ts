import { z } from "zod";
import { weekOf } from "@/engine/trend";
import { buildReport } from "@/product/report";
import { day } from "@/product/rules";
import { api } from "@/server/api";

/** Keeps the week as it is now, so a link shows what you meant to send even if a count changes later. */
export const POST = api(async ({ ws, body }) => {
  const week = weekOf((await body(z.object({ week: day }))).week), old = ws.data.list<{ id: string }>("report", { where: { week } })[0], now = buildReport(ws, week);
  const row = old ? ws.data.update<{ id: string }>("report", old.id, { body: now }) : ws.data.insert<{ id: string }>("report", { week, body: now });
  ws.record("report.saved", `week of ${week}`);
  return { id: row.id };
});
