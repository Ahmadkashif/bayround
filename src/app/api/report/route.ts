import { weekOf } from "@/engine/trend";
import { buildReport, reportPdf, reportXlsx } from "@/product/report";
import { day } from "@/product/rules";
import { api, download } from "@/server/api";

export const GET = api(async ({ ws, req }) => {
  const q = new URL(req.url).searchParams, week = weekOf(day.parse(q.get("week"))), r = buildReport(ws, week);
  if (q.get("as") === "xlsx") return download(new Uint8Array(reportXlsx(ws.id, r)), `bayround-${week}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  return download(new Uint8Array(await reportPdf(r)), `bayround-${week}.pdf`, "application/pdf");
});
