/** A made-up greenhouse for "try it with sample data" and `npm run seed`. Every name and past count is invented.
 *  The three card photos are real, from the Pisa set in DATA_LICENSES.md, with the marks our own model made on them. */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FIRST_STEPS, INSECTS } from "../engine/insects.ts";
import { addDays, weekOf } from "../engine/trend.ts";
import { db } from "../server/db.ts";
import { saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import { follow } from "./follow.ts";
import type { Counts, Dot } from "./types.ts";
import { today } from "../server/zone.ts";

type Photo = { file: string; w: number; h: number; pxPerMm: number; soft: number; marks: Dot[] };
const WHO = "Sample Scout", WEEKS = 8;
/** Per card, oldest week first. One number per card in the last column of a bay is this week. */
const PLAN: { house: string; bays: { name: string; crop: string; card: string; photos?: boolean; cards: number[][]; mirid?: number[]; thrips?: number[][] }[] }[] = [
  { house: "North house", bays: [
    { name: "Bay 1", crop: "Tomato", card: "250x100", cards: [[3, 2, 4, 3, 5, 3, 4, 3], [1, 2, 2, 1, 3, 2, 2, 3], [4, 5, 3, 6, 4, 5, 4, 5], [2, 1, 3, 2, 2, 4, 3, 2]], mirid: [2, 2, 3, 3, 4, 5, 6, 7] },
    { name: "Bay 2", crop: "Tomato", card: "250x200", photos: true, cards: [[4, 3, 5, 6, 8, 9, 13, 0], [3, 4, 4, 5, 6, 9, 11, 0], [6, 7, 9, 12, 15, 22, 38, 0], [2, 3, 3, 4, 6, 8, 12, 21], [3, 2, 4, 3, 5, 7, 10, 17]], mirid: [1, 0, 1, 1, 0, 1, 1, 1] },
    { name: "Bay 3", crop: "Cucumber", card: "250x100", cards: [[2, 3, 2, 4, 3, 4, 5, 11], [4, 3, 5, 4, 5, 4, 6, 14], [1, 2, 1, 2, 3, 2, 3, 8], [3, 4, 3, 3, 4, 5, 4, 12], [5, 4, 6, 5, 4, 6, 7, 16]] },
  ] },
  { house: "South house", bays: [
    { name: "Bay 4", crop: "Sweet pepper", card: "250x100", cards: [[9, 8, 9, 7, 5, 4, 3, 2], [11, 12, 9, 8, 6, 5, 3, 3], [7, 8, 6, 5, 5, 3, 2, 1], [12, 10, 11, 9, 6, 4, 4, 2]], mirid: [0, 1, 2, 4, 6, 8, 9, 11], thrips: [[2, 3, 2, 3, 2, 3, 3, 2], [1, 2, 2, 1, 2, 2, 1, 2], [3, 2, 4, 3, 3, 2, 3, 3], [2, 2, 1, 2, 3, 2, 2, 2]] },
    { name: "Bay 5", crop: "Sweet pepper", card: "250x100", cards: [[2, 1, 2, 3, 2, 2, 3, 2], [3, 2, 3, 2, 4, 3, 2, 3], [1, 2, 1, 1, 2, 1, 2, -1], [2, 3, 2, 4, 3, 3, 4, 3]], thrips: [[4, 5, 6, 5, 7, 6, 8, 9], [3, 4, 3, 5, 4, 6, 7, 8], [5, 4, 6, 7, 6, 8, 9, -1], [2, 3, 4, 3, 5, 5, 6, 7]] },
  ] },
];

export async function seedSample({ id: ws, data }: { id: string; data: Scoped }) {
  const folder = join(process.cwd(), "assets/sample"), list = join(folder, "sample.json");
  const photos: Photo[] = existsSync(list) ? JSON.parse(readFileSync(list, "utf8")) : [];
  const files: string[] = [];
  for (const p of photos) files.push((await saveFile(ws, null, { name: p.file, bytes: readFileSync(join(folder, p.file)) })).id);
  const now = today({ id: ws }), day = (week: number) => addDays(now, -7 * (WEEKS - 1 - week));
  db().transaction(() => {
    for (const i of INSECTS) data.insert("insect", { key: i.key, active: ["whitefly", "mirid", "thrips"].includes(i.key), act: i.key === "whitefly" ? 25 : (i.start?.act ?? null), look: i.key === "whitefly" ? 10 : i.start ? Math.round(i.start.act / 2) : null });
    for (const s of FIRST_STEPS) data.insert("step", s);
    for (const h of PLAN) {
      const house = data.insert<{ id: string }>("house", { name: h.house });
      for (const b of h.bays) {
        const bay = data.insert<{ id: string }>("bay", { house_id: house.id, name: b.name, crop: b.crop });
        b.cards.forEach((counts, c) => {
          const done = counts.at(-1)! >= 0, spot = data.insert<{ id: string }>("spot", { bay_id: bay.id, label: String(c + 1), card: b.card, hung: done ? now : day(WEEKS - 2) });
          counts.forEach((n, w) => {
            if (n < 0) return;
            const base = { id: randomUUID(), spot_id: spot.id, hung: addDays(day(w), -7), read_on: day(w), taken_name: WHO, client_id: randomUUID() }, p = b.photos && w === WEEKS - 1 ? photos[c] : undefined;
            if (p) {
              const machine: Counts = { whitefly: p.marks.filter((m) => m.k === "whitefly").length, mirid: p.marks.filter((m) => m.k === "mirid").length };
              data.insert("reading", { ...base, source: "photo", state: "check", file_id: files[c], marks: p.marks, counts: machine, machine, width_mm: p.w, height_mm: p.h, px_per_mm: p.pxPerMm, soft_mm: p.soft, model: "bayround-1" });
              return;
            }
            const whitefly = n || [14, 22, 60][c], more = b.mirid ? { mirid: Math.max(0, b.mirid[w] + ((c * 5 + w) % 3) - 1) } : {};
            data.insert("reading", { ...base, source: "typed", state: "checked", checked_name: WHO, checked_at: `${day(w)}T10:00:00.000Z`, counts: { whitefly, ...more, ...(b.thrips ? { thrips: b.thrips[c][w] } : {}) } });
          });
        });
        // The plan's own steps, made the same way as for a real grower.
        for (const w of [WEEKS - 2, WEEKS - 1]) follow(ws, bay.id, day(w));
      }
    }
    const old = weekOf(day(WEEKS - 2));
    for (const t of data.list<{ id: string; week: string }>("task")) if (t.week === old) data.update("task", t.id, { done_at: `${addDays(day(WEEKS - 2), 1)}T17:30:00.000Z`, done_name: WHO, note: "Young stages under the lower leaves, most near card 3." });
  })();
  db().prepare("insert into audit (workspace_id, user_id, user_name, action, subject) values (?, null, ?, 'site.set up', 'Sample greenhouse')").run(ws, WHO);
}
