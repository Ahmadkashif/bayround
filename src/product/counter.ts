/** Counts photos one at a time in the background, so the grower can walk on to the next card. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type * as Ort from "onnxruntime-node";
import sharp from "sharp";
import { countInsects, SCALE } from "../engine/count.ts";
import { CARDS } from "../engine/insects.ts";
import { edgeBlur, findCard, flatten, type Quad, turnTo } from "../engine/photo.ts";
import { db } from "../server/db.ts";
import { deleteFile, readFile, saveFile } from "../server/files.ts";
import { scoped } from "../server/scoped.ts";
import type { Counts, Dot, ReadingRow } from "./types.ts";

export const MODEL = "bayround-1";
const kept = globalThis as typeof globalThis & { __model?: Promise<Ort.InferenceSession>; __queue?: Promise<void>; __resumed?: boolean };
/** This library sends usage data to its maker unless told not to, and it reads that setting when it loads. */
const runtime = () => { process.env.ORT_DISABLE_TELEMETRY = "1"; return import("onnxruntime-node"); };
const session = () => (kept.__model ??= runtime().then((ort) => ort.InferenceSession.create(readFileSync(join(process.cwd(), "models", `${MODEL}.onnx`)), { intraOpNumThreads: 2, graphOptimizationLevel: "all" })));

/** Below this the insects are too small to tell apart. Both limits were set on tuning photos: see docs/METHOD.md. */
export const LEAST_PX = 8, MOST_SOFT = 0.65;
const WHY = {
  none: "We can't find a yellow or blue card in this photo. Come closer, with a little space around the card, and try again.",
  cut: "The card touches the edge of the photo, or a part of it is outside. Step back until you see a little space around all four edges.",
  shape: "We can't see the card's four edges clearly. Take the photo straight on, with nothing in front of the card.",
  far: "The card is too small in this photo to see whiteflies. Move closer until there is only a little space around it.",
  soft: "This photo is not sharp enough to count. Hold still, tap the card on the screen to focus, and try again.",
  size: "This card doesn't have the shape of the size set for this spot. Check the card size in Cards, or take the photo straight on.",
};
export class Refused extends Error {}

export type Counted = { marks: Dot[]; counts: Counts; jpeg: Buffer; w: number; h: number; pxPerMm: number; soft: number };

export async function countPhoto(bytes: Uint8Array, card: string, corners?: Quad): Promise<Counted> {
  const upright = sharp(bytes, { limitInputPixels: 120e6 }).rotate().removeAlpha().toColourspace("srgb");
  const { data, info } = await upright.raw().toBuffer({ resolveWithObject: true }).catch(() => { throw new Refused("We can't read this photo. Try taking it again."); });
  const big = { w: info.width, h: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.length) };
  const { long, short } = CARDS[card];
  let quad: Quad, colour: "yellow" | "blue" = "yellow";
  if (corners) {
    quad = corners.map(([x, y]) => [x * big.w, y * big.h]) as Quad;
    if (turnTo(quad, long, short).off > 0.35) throw new Refused(WHY.size);
  } else {
    const k = Math.min(1, 800 / Math.max(big.w, big.h)), w = Math.round(big.w * k), h = Math.round(big.h * k);
    const small = await sharp(big.data, { raw: { width: big.w, height: big.h, channels: 3 } }).resize(w, h, { fit: "fill" }).raw().toBuffer();
    const found = findCard({ w, h, data: new Uint8Array(small) });
    if (!found.ok) throw new Refused(WHY[found.why]);
    quad = found.quad.map(([x, y]) => [((x + 0.5) * big.w) / w, ((y + 0.5) * big.h) / h]) as Quad;
    colour = found.colour;
    const { off } = turnTo(quad, long, short);
    // A card that just touches the edge of the photo is fine. One with a strip missing is not.
    if (found.cut && off > 0.07) throw new Refused(WHY.cut);
    if (off > 0.22) throw new Refused(WHY.size);
  }
  const size = turnTo(quad, long, short);
  if (size.pxPerMm < LEAST_PX) throw new Refused(WHY.far);
  const soft = edgeBlur(big, quad, size.pxPerMm);
  if (soft > MOST_SOFT) throw new Refused(WHY.soft);
  const flat = flatten(big, quad, Math.round(size.w * SCALE), Math.round(size.h * SCALE));
  const jpeg = await sharp(flat.data, { raw: { width: flat.w, height: flat.h, channels: 3 } }).jpeg({ quality: 80, mozjpeg: true }).toBuffer();
  if (corners) { // no colour was looked for, so look at the card itself
    let red = 0, blue = 0;
    for (let i = 0; i < flat.data.length; i += 300) { red += flat.data[i]; blue += flat.data[i + 2]; }
    if (blue > red) colour = "blue";
  }
  let marks: Dot[] = [];
  const counts: Counts = {};
  if (colour === "yellow") {
    const s = await session();
    const { Tensor } = await runtime();
    const got = await countInsects(flat, async (x, H, W) => (await s.run({ photo: new Tensor("float32", x, [1, 3, H, W]) })).maps.data as Float32Array);
    marks = got.map((m) => ({ k: m.kind, x: +m.x.toFixed(2), y: +m.y.toFixed(2), s: +m.score.toFixed(2), by: "m" }));
    for (const kind of ["whitefly", "mirid"]) counts[kind] = marks.filter((m) => m.k === kind).length;
  }
  return { marks, counts, jpeg, w: size.w, h: size.h, pxPerMm: size.pxPerMm, soft };
}

async function run(id: string) {
  const row = db().prepare("select r.*, r.workspace_id, s.card from reading r join spot s on s.id = r.spot_id where r.id = ? and r.state = 'counting'").get(id) as (ReadingRow & { workspace_id: string; card: string }) | undefined;
  if (!row?.file_id) return;
  const data = scoped(row.workspace_id);
  try {
    const c = await countPhoto(readFile(row.workspace_id, row.file_id).data, row.card, row.corners ? JSON.parse(row.corners) : undefined);
    if (!data.find("reading", id)) return; // deleted while we counted
    // Keep the flat picture of the card only. The original, with its place and time data, goes.
    const file = await saveFile(row.workspace_id, null, { name: `card-${row.read_on}.jpg`, bytes: new Uint8Array(c.jpeg) });
    const tracked = new Set((data.list<{ key: string; active: number }>("insect")).filter((i) => i.active).map((i) => i.key));
    data.update("reading", id, {
      state: "check", file_id: file.id, marks: c.marks.filter((m) => tracked.has(m.k)), machine: c.counts, model: MODEL,
      counts: Object.fromEntries(Object.entries(c.counts).filter(([k]) => tracked.has(k))), width_mm: c.w, height_mm: c.h, px_per_mm: c.pxPerMm, soft_mm: c.soft,
    });
    deleteFile(row.workspace_id, row.file_id);
  } catch (e) {
    if (!(e instanceof Refused)) console.error("Counting failed", id, e);
    if (data.find("reading", id)) data.update("reading", id, { state: "refused", problem: e instanceof Refused ? e.message : "Something went wrong while counting this photo. Take it again, or type the numbers in." });
  }
}

export function queue(id: string): Promise<void> {
  return (kept.__queue = (kept.__queue ?? Promise.resolve()).then(() => run(id)).catch((e) => console.error("Queue", e)));
}
/** After a restart, photos that were waiting are counted. */
export function resume() {
  if (kept.__resumed) return;
  kept.__resumed = true;
  for (const { id } of db().prepare("select id from reading where state = 'counting' order by created_at").all() as { id: string }[]) void queue(id);
}
