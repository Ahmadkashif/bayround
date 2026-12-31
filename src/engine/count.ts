/** Runs the counting model over a flat card, piece by piece, and turns its two maps into marks. */
import type { Picture } from "./photo.ts";

/** Pixels per millimetre the model was trained at. */
export const SCALE = 14;
export type Auto = "whitefly" | "mirid";
export type Mark = { kind: Auto; /** Millimetres from the top left of the flat card */ x: number; y: number; score: number };
/** Picture values 0 to 1, colour by colour, in; two maps at half size out. */
export type Model = (input: Float32Array<ArrayBuffer>, h: number, w: number) => Promise<Float32Array>;
/** Set on the tuning photos, never on the test photos. See docs/METHOD.md. */
export const SURE: Record<Auto, number> = { whitefly: 0.22, mirid: 0.3 };
/** Marks this close together are one insect, in millimetres. */
const APART: Record<Auto, number> = { whitefly: 0.9, mirid: 1.6 };
const KINDS: Auto[] = ["whitefly", "mirid"];
const TILE = 1024, LAP = 64;

export async function countInsects(card: Picture, model: Model, sure = SURE, scale = SCALE): Promise<Mark[]> {
  const marks: Mark[] = [], { w, h, data } = card;
  for (let top = 0; ; top += TILE - 2 * LAP) {
    for (let left = 0; ; left += TILE - 2 * LAP) {
      // Sizes must divide by 16. What falls outside the card is filled with its edge pixels.
      const tw = Math.min(TILE, Math.ceil((w - left) / 16) * 16), th = Math.min(TILE, Math.ceil((h - top) / 16) * 16);
      const input = new Float32Array(3 * tw * th);
      for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
        const o = 3 * (Math.min(h - 1, top + y) * w + Math.min(w - 1, left + x)), i = y * tw + x;
        input[i] = data[o] / 255; input[i + tw * th] = data[o + 1] / 255; input[i + 2 * tw * th] = data[o + 2] / 255;
      }
      const map = await model(input, th, tw), mw = tw / 2, mh = th / 2;
      const last = { x: left + tw >= w, y: top + th >= h };
      for (const [k, kind] of KINDS.entries()) for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) {
        const at = (X: number, Y: number) => (X < 0 || Y < 0 || X >= mw || Y >= mh ? 0 : map[k * mw * mh + Y * mw + X]);
        const v = at(x, y);
        if (v < sure[kind]) continue;
        // Each point belongs to one piece only: pieces share a strip, and each keeps up to the middle of it.
        const px = left + 2 * x + 1, py = top + 2 * y + 1;
        if (px >= w || py >= h || (left && 2 * x < LAP) || (top && 2 * y < LAP) || (!last.x && 2 * x >= tw - LAP) || (!last.y && 2 * y >= th - LAP)) continue;
        let peak = true;
        for (let j = -1; j <= 1 && peak; j++) for (let i = -1; i <= 1; i++) if ((i || j) && (at(x + i, y + j) > v || (at(x + i, y + j) === v && (j < 0 || (j === 0 && i < 0))))) { peak = false; break; }
        if (peak) marks.push({ kind, x: px / scale, y: py / scale, score: v });
      }
      if (last.x) break;
    }
    if (top + TILE >= h) break;
  }
  const kept: Mark[] = [];
  const cells = new Map<string, Mark[]>();
  for (const m of marks.sort((a, b) => b.score - a.score)) {
    const d = APART[m.kind], cx = Math.floor(m.x / d), cy = Math.floor(m.y / d);
    let near = false;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) near ||= (cells.get(`${m.kind} ${cx + i} ${cy + j}`) ?? []).some((o) => Math.hypot(o.x - m.x, o.y - m.y) < d);
    if (near) continue;
    const key = `${m.kind} ${cx} ${cy}`;
    cells.set(key, [...(cells.get(key) ?? []), m]);
    kept.push(m);
  }
  return kept;
}
