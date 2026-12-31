/**
 * The simple way, to compare with: pale spots that stand out from the yellow around them.
 * Whiteflies are pale and yellow glue has almost no blue, so the blue channel against its surroundings is the best simple signal.
 */
import { SCALE } from "../src/engine/count.ts";
import type { Picture } from "../src/engine/photo.ts";

function box(a: Float32Array, w: number, h: number, r: number): Float32Array {
  const mid = new Float32Array(a.length), out = new Float32Array(a.length);
  for (const [from, to, n, m, step, jump] of [[a, mid, h, w, 1, w], [mid, out, w, h, w, 1]] as const)
    for (let i = 0; i < n; i++) {
      let sum = 0;
      const at = (k: number) => from[i * jump + Math.min(m - 1, Math.max(0, k)) * step];
      for (let k = -r; k <= r; k++) sum += at(k);
      for (let k = 0; k < m; k++) { to[i * jump + k * step] = sum / (2 * r + 1); sum += at(k + r + 1) - at(k - r); }
    }
  return out;
}
export function plainMarks(p: Picture, sizeMm: number, least = 4) {
  const { w, h } = p, blue = new Float32Array(w * h), r = Math.max(1, Math.round((sizeMm * SCALE) / 4)), apart = Math.round(sizeMm * SCALE * 0.6);
  for (let i = 0; i < w * h; i++) blue[i] = p.data[3 * i + 2];
  // How much paler the spot is than the palest of eight places around it, so lines, edges and glare don't count.
  const spot = box(box(blue, w, h, r), w, h, r), far = sizeMm * SCALE, s = new Float32Array(w * h);
  const ring = Array.from({ length: 8 }, (_, i) => [Math.round(far * Math.cos((i * Math.PI) / 4)), Math.round(far * Math.sin((i * Math.PI) / 4))]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let most = 0;
    for (const [i, j] of ring) { const X = Math.min(w - 1, Math.max(0, x + i)), Y = Math.min(h - 1, Math.max(0, y + j)); most = Math.max(most, spot[Y * w + X]); }
    s[y * w + x] = spot[y * w + x] - most;
  }
  const peaks: { x: number; y: number; s: number }[] = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const v = s[y * w + x];
    if (v > least && v >= s[y * w + x - 1] && v > s[y * w + x + 1] && v >= s[(y - 1) * w + x] && v > s[(y + 1) * w + x]) peaks.push({ x, y, s: v });
  }
  peaks.sort((a, b) => b.s - a.s);
  const kept: typeof peaks = [], cells = new Map<string, typeof peaks>();
  for (const q of peaks) {
    const cx = Math.floor(q.x / apart), cy = Math.floor(q.y / apart);
    let near = false;
    for (let j = -1; j <= 1 && !near; j++) for (let i = -1; i <= 1 && !near; i++) near = (cells.get(`${cx + i},${cy + j}`) ?? []).some((k) => Math.hypot(k.x - q.x, k.y - q.y) < apart);
    if (near) continue;
    kept.push(q); const c = `${cx},${cy}`; cells.set(c, [...(cells.get(c) ?? []), q]);
  }
  return kept.map((q) => ({ kind: "whitefly" as const, x: q.x / SCALE, y: q.y / SCALE, score: q.s }));
}
