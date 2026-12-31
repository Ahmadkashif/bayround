/** One week on one page, for the grower's own team or their advisor. */
import fontkit from "@pdf-lib/fontkit";
import { strToU8, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";
import { insect } from "../engine/insects.ts";
import { addDays, type Status } from "../engine/trend.ts";
import { db } from "../server/db.ts";
import { loadSite, siteWeek, tasksOf } from "./site.ts";
import type { ReadingRow } from "./types.ts";

export const WORDS: Record<Status, string> = { act: "Over your line", rising: "Rising", look: "Look closer", early: "No trend yet", quiet: "Quiet", none: "Not counted" };
export type ReportBody = {
  site: string; week: string; to: string; made: string; sample: boolean;
  insects: { key: string; name: string; helper: boolean }[];
  bays: { house: string; bay: string; crop: string; status: Status; read: number; cards: number; unchecked: number; hot: string[]; weeksToAct: number | null;
    numbers: Record<string, { level: number | null; past: (number | null)[]; change: string; act: number | null; status: Status }> }[];
  tasks: { bay: string; text: string; due: string; done: string | null; note: string }[];
};

export function buildReport(ws: { id: string; name: string; sample: boolean }, week: string): ReportBody {
  const site = loadSite(ws.id), views = siteWeek(site, week), to = addDays(week, 6);
  const bayName = new Map(site.bays.map((b) => [b.id, b.name]));
  return {
    site: ws.name, week, to, made: new Date().toISOString().slice(0, 10), sample: ws.sample,
    insects: site.insects.map((i) => ({ key: i.key, name: i.name, helper: i.helper })),
    bays: views.map((v) => ({
      house: site.houses.find((h) => h.id === v.bay.house_id)!.name, bay: v.bay.name, crop: v.bay.crop, status: v.worst?.status ?? "none", read: v.read, cards: v.spots.length, unchecked: v.unchecked,
      hot: [...new Set(v.insects.flatMap((i) => i.week.hot))].map((id) => v.spots.find((s) => s.id === id)!.label), weeksToAct: v.worst?.weeksToAct ?? null,
      numbers: Object.fromEntries(v.insects.map((i) => [i.insect.key, { level: i.week.level, past: i.past, change: i.week.change, act: site.lines(v.bay.id, i.insect.key).act, status: i.week.status }])),
    })),
    tasks: tasksOf(ws.id).filter((t) => t.week === week || (!t.done_at && t.week < week)).map((t) => ({ bay: bayName.get(t.bay_id) ?? "", text: t.text, due: t.due_on, done: t.done_name ? `${t.done_name}, ${t.done_at!.slice(0, 10)}` : null, note: t.note })),
  };
}

export const show = (n: number | null) => (n === null ? "-" : n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toString());
export const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const INK = rgb(0.075, 0.17, 0.12), SOFT = rgb(0.32, 0.4, 0.35), YELLOW = rgb(1, 0.82, 0.1);
const TINT: Record<Status, ReturnType<typeof rgb>> = { act: rgb(0.66, 0.12, 0.1), rising: rgb(0.62, 0.3, 0), look: rgb(0.4, 0.34, 0), early: SOFT, quiet: rgb(0.1, 0.39, 0.22), none: SOFT };

export async function reportPdf(r: ReportBody): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const face = (f: string) => pdf.embedFont(readFileSync(join(process.cwd(), "assets/fonts", f)), { subset: true });
  const [text, bold] = await Promise.all([face("Barlow-Regular.ttf"), face("BarlowSemiCondensed-SemiBold.ttf")]);
  pdf.setTitle(`${r.site}, week of ${longDate(r.week)}`); pdf.setLanguage("en"); pdf.setCreator("Bayround");
  const W = 612, H = 792, L = 44, R = W - 44;
  let page: PDFPage, y = 0;
  // The fonts cover Latin letters only. Anything else becomes a box in the PDF, never a failure.
  const put = (s: string, x: number, size: number, font: PDFFont = text, color = INK, right = false) => { page.drawText(s, { x: right ? x - font.widthOfTextAtSize(s, size) : x, y, size, font, color }); };
  const cut = (s: string, width: number, size: number, font: PDFFont = text) => { let t = s; while (t && font.widthOfTextAtSize(t, size) > width) t = t.slice(0, -1); return t === s ? s : `${t.slice(0, -2).trimEnd()}...`; };
  const wrap = (s: string, width: number, size: number) => { const out: string[] = [""]; for (const word of s.split(/\s+/)) { const t = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (text.widthOfTextAtSize(t, size) <= width) out[out.length - 1] = t; else out.push(cut(word, width, size)); } return out; };
  const next = () => { page = pdf.addPage([W, H]); y = H - 50; };
  const room = (h: number) => { if (y - h < 56) next(); };
  next();
  page!.drawRectangle({ x: 0, y: H - 12, width: W, height: 12, color: YELLOW });
  put(cut(r.site, R - L, 22, bold), L, 22, bold); y -= 20;
  put(`Sticky card round, ${longDate(r.week)} to ${longDate(r.to)}${r.sample ? ". SAMPLE DATA" : ""}`, L, 11, text, SOFT); y -= 16;
  put("Numbers are insects per card per week, whatever the days on the hook.", L, 9.5, text, SOFT); y -= 26;
  const cols = r.insects.slice(0, 6), first = L + 205, step = (R - first) / Math.max(1, cols.length);
  const head = () => {
    put("Bay", L, 9.5, bold); put("Cards", L + 172, 9.5, bold);
    const y0 = y;
    cols.forEach((c, i) => { y = y0; for (const l of wrap(c.name, step - 6, 8.5).slice(0, 3).reverse()) { put(l, first + (i + 1) * step, 8.5, bold, INK, true); y += 9.5; } });
    y = y0 - 5; page!.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 1, color: INK }); y -= 15;
  };
  y -= 14; head();
  for (const b of r.bays) {
    if (y < 90) { next(); y -= 20; head(); }
    put(cut(`${b.house}, ${b.bay}`, 165, 11, bold), L, 11, bold);
    put(`${b.read}/${b.cards}`, L + 172, 10);
    cols.forEach((c, i) => {
      const n = b.numbers[c.key], x = first + (i + 1) * step;
      put(show(n?.level ?? null), x, 11, bold, n && n.status !== "quiet" && !c.helper ? TINT[n.status] : INK, true);
      const pts = (n?.past ?? []).map((v, k) => [x - step + 14 + (k / 7) * (step - 46), v] as const).filter((p): p is readonly [number, number] => p[1] !== null), top = Math.max(1, ...pts.map((p) => p[1]));
      for (let k = 1; k < pts.length; k++) page!.drawLine({ start: { x: pts[k - 1][0], y: y - 1 + (pts[k - 1][1] / top) * 11 }, end: { x: pts[k][0], y: y - 1 + (pts[k][1] / top) * 11 }, thickness: 1, color: SOFT });
    });
    y -= 13;
    const more = [b.crop, b.hot.length ? `highest: card ${b.hot.join(", ")}` : "", b.weeksToAct ? `about ${b.weeksToAct} ${b.weeksToAct === 1 ? "week" : "weeks"} to your line` : "", b.unchecked ? `${b.unchecked} not checked by a person` : ""].filter(Boolean).join("; ");
    put(WORDS[b.status], L, 9.5, bold, TINT[b.status]); put(cut(more, R - L - 80, 9.5), L + 76, 9.5, text, SOFT);
    y -= 8; page!.drawLine({ start: { x: L, y }, end: { x: R, y }, thickness: 0.4, color: SOFT }); y -= 16;
  }
  y -= 8; room(60); put("What to do", L, 14, bold); y -= 18;
  if (!r.tasks.length) { put("Nothing on the list for this week.", L, 10.5); y -= 14; }
  for (const t of r.tasks) {
    const lines = wrap(t.text, R - L - 130, 10.5);
    room(lines.length * 13 + 22);
    page!.drawRectangle({ x: L, y: y - 1.5, width: 9, height: 9, borderColor: INK, borderWidth: 1, color: t.done ? INK : undefined });
    const y0 = y;
    for (const l of lines) { put(l, L + 16, 10.5); y -= 13; }
    const low = y; y = y0; put(t.done ? "Done" : `By ${longDate(t.due)}`, R, 9.5, bold, SOFT, true); y = low;
    put(cut([t.bay, t.done && `done by ${t.done}`, t.note].filter(Boolean).join(". "), R - L - 20, 9.5), L + 16, 9.5, text, SOFT); y -= 17;
  }
  const pages = pdf.getPages();
  pages.forEach((p, i) => { page = p; y = 30; put(`Made with Bayround on ${longDate(r.made)}. On photos, a machine counts whiteflies and predatory bugs. Where it says not checked, no person has looked yet.`, L, 8, text, SOFT); put(`${i + 1} of ${pages.length}`, R, 8, text, SOFT, true); });
  return pdf.save();
}

type Cell = string | number | null;
/** A small spreadsheet writer. Text is stored as text, so nothing typed by a person can run as a formula. */
export function xlsx(sheets: { name: string; rows: Cell[][] }[]): Uint8Array {
  const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const col = (i: number): string => (i >= 26 ? col(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", pkg = "http://schemas.openxmlformats.org/package/2006";
  const files: Record<string, string> = {
    "[Content_Types].xml": `${x}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${x}<Relationships xmlns="${pkg}/relationships"><Relationship Id="r1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${x}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${x}<Relationships xmlns="${pkg}/relationships">${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rs" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${x}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
  };
  sheets.forEach((s, n) => {
    const widths = (s.rows[0] ?? []).map((_, c) => Math.min(60, 2 + Math.max(...s.rows.slice(0, 200).map((r) => String(r[c] ?? "").length))));
    files[`xl/worksheets/sheet${n + 1}.xml`] = `${x}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : ""}<sheetData>${s.rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => (v === null ? "" : typeof v === "number" ? `<c r="${col(c)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(c)}${i + 1}" t="inlineStr"${i ? "" : ' s="1"'}><is><t xml:space="preserve">${esc(v)}</t></is></c>`)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  });
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

/** The week as on screen, the tasks, and every count ever made with what the machine said beside it. */
export function reportXlsx(ws: string, r: ReportBody): Uint8Array {
  const rows = db().prepare(`select r.*, s.label, b.name bay, h.name house from reading r join spot s on s.id = r.spot_id join bay b on b.id = s.bay_id join house h on h.id = b.house_id
    where r.workspace_id = ? and r.state in ('check','checked') order by r.read_on, h.name, b.name, s.label`).all(ws) as (ReadingRow & { label: string; bay: string; house: string })[];
  const num = (v: number | null | undefined) => (v === null || v === undefined ? null : Math.round(v * 100) / 100);
  return xlsx([
    { name: `Week of ${r.week}`, rows: [["Greenhouse", "Bay", "Crop", "Status", "Cards counted", "Cards", ...r.insects.flatMap((i) => [`${i.name} per card per week`, `${i.name} act line`])],
      ...r.bays.map((b): Cell[] => [b.house, b.bay, b.crop, WORDS[b.status], b.read, b.cards, ...r.insects.flatMap((i) => [num(b.numbers[i.key]?.level), num(b.numbers[i.key]?.act)])])] },
    { name: "Tasks", rows: [["Bay", "Task", "Due", "Done by", "Note"], ...r.tasks.map((t): Cell[] => [t.bay, t.text, t.due, t.done, t.note])] },
    { name: "All counts", rows: [["Greenhouse", "Bay", "Card", "Hung", "Counted", "Insect", "Count", "Machine count", "Source", "Counted by", "Checked by", "Note"],
      ...rows.flatMap((x) => { const m = x.machine ? JSON.parse(x.machine) : {}; return Object.entries(JSON.parse(x.counts) as Record<string, number>).map(([k, n]): Cell[] => [x.house, x.bay, x.label, x.hung, x.read_on, insect(k).name, n, m[k] ?? null, x.source === "photo" ? "photo" : "typed in", x.taken_name, x.checked_name, x.note]); })] },
  ]);
}
