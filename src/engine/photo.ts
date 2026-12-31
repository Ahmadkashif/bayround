/**
 * Finds the sticky card in a photo and lays it flat, so a millimetre is the same everywhere on it.
 * Works on plain pixels. No web code, no picture library.
 */
export type Picture = { w: number; h: number; /** RGB, 3 bytes a pixel */ data: Uint8Array };
export type Point = [number, number];
export type Quad = [Point, Point, Point, Point]; // top left, top right, bottom right, bottom left
export type Colour = "yellow" | "blue";
export type Found = { ok: true; quad: Quad; colour: Colour; /** The card touches the edge of the photo, so a little of it may be missing. */ cut: boolean } | { ok: false; why: "none" | "shape" };

const hueOf = (r: number, g: number, b: number) => {
  const hi = Math.max(r, g, b), c = hi - Math.min(r, g, b) || 1;
  return hi === r ? (60 * (g - b)) / c : hi === g ? 120 + (60 * (b - r)) / c : 240 + (60 * (r - g)) / c;
};
const isColour = (r: number, g: number, b: number): Colour | null => {
  const hi = Math.max(r, g, b), c = hi - Math.min(r, g, b), hue = hueOf(r, g, b);
  if (hi < 70 || c < 0.4 * hi) return null;
  if (hue >= 34 && hue <= 72) return "yellow";
  if (hue >= 190 && hue <= 245 && c > 0.5 * hi) return "blue";
  return null;
};

/** The biggest patch of card colour, with printed lines and insects closed over. */
function patch(p: Picture, colour: Colour): { mask: Uint8Array; size: number } {
  const { w, h, data } = p, n = w * h, r = Math.max(2, Math.round(Math.max(w, h) / 160));
  const m = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (isColour(data[3 * i], data[3 * i + 1], data[3 * i + 2]) === colour) m[i] = 1;
  const first = biggest(spread(spread(m, w, h, r, 1), w, h, r, 0), w, h);
  if (!first.size) return first;
  // One card has one colour. Leaves with sun on them are close, so keep only what matches the middle of the range.
  const hues: number[] = [];
  for (let i = 0; i < n; i += 7) if (first.mask[i] && m[i]) hues.push(hueOf(data[3 * i], data[3 * i + 1], data[3 * i + 2]));
  const mid = hues.sort((a, b) => a - b)[hues.length >> 1];
  for (let i = 0; i < n; i++) if (m[i] && Math.abs(hueOf(data[3 * i], data[3 * i + 1], data[3 * i + 2]) - mid) > 11) m[i] = 0;
  // Close over lines and insects, then cut off thin things that touch the card.
  const solid = spread(spread(m, w, h, r, 1), w, h, r, 0);
  return biggest(spread(spread(solid, w, h, 3 * r, 0), w, h, 3 * r, 1).map((v, i) => v & solid[i]), w, h);
}
function biggest(m: Uint8Array, w: number, h: number): { mask: Uint8Array; size: number } {
  const n = w * h, seen = new Int32Array(n), stack = new Int32Array(n);
  let id = 0, best = 0, size = 0;
  for (let s = 0; s < n; s++) {
    if (!m[s] || seen[s]) continue;
    let top = 0, count = 0;
    stack[top++] = s; seen[s] = ++id;
    while (top) {
      const i = stack[--top], x = i % w;
      count++;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < n && m[j] && !seen[j]) { seen[j] = id; stack[top++] = j; }
    }
    if (count > size) { size = count; best = id; }
  }
  return { mask: Uint8Array.from(seen, (v) => +(v === best && best > 0)), size };
}

/** Grows (to = 1) or shrinks (to = 0) a mask by r. Outside the picture counts as unchanged. */
function spread(m: Uint8Array, w: number, h: number, r: number, to: 0 | 1): Uint8Array<ArrayBuffer> {
  const pass = (src: Uint8Array, len: number, lines: number, step: number, jump: number) => {
    const out = Uint8Array.from(src);
    for (let l = 0; l < lines; l++) {
      let last = -Infinity;
      for (let i = 0; i < len; i++) { if (src[l * jump + i * step] === to) last = i; if (i - last <= r) out[l * jump + i * step] = to; }
      last = Infinity;
      for (let i = len - 1; i >= 0; i--) { if (src[l * jump + i * step] === to) last = i; if (last - i <= r) out[l * jump + i * step] = to; }
    }
    return out;
  };
  return pass(pass(m, w, h, 1, w), h, w, w, 1);
}

const cross = (o: Point, a: Point, b: Point) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const dist = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const area = (q: Point[]) => Math.abs(q.reduce((s, p, i) => s + p[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * p[1], 0)) / 2;

function hull(pts: Point[]): Point[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Point[]) => {
    const out: Point[] = [];
    for (const p of list) { while (out.length > 1 && cross(out[out.length - 2], out[out.length - 1], p) <= 0) out.pop(); out.push(p); }
    return out.slice(0, -1);
  };
  return [...half(s), ...half(s.reverse())];
}

type Line = { x: number; y: number; dx: number; dy: number };
/** A straight line through points, ignoring strays such as a clip or a bent corner. */
function fit(pts: Point[], a: Point, b: Point): Line {
  let keep = pts, line: Line = { x: a[0], y: a[1], dx: b[0] - a[0], dy: b[1] - a[1] };
  for (let round = 0; round < 4 && keep.length > 5; round++) {
    const x = keep.reduce((s, p) => s + p[0], 0) / keep.length, y = keep.reduce((s, p) => s + p[1], 0) / keep.length;
    let xx = 0, xy = 0, yy = 0;
    for (const p of keep) { xx += (p[0] - x) ** 2; xy += (p[0] - x) * (p[1] - y); yy += (p[1] - y) ** 2; }
    const t = 0.5 * Math.atan2(2 * xy, xx - yy);
    line = { x, y, dx: Math.cos(t), dy: Math.sin(t) };
    const off = (p: Point) => Math.abs((p[0] - x) * line.dy - (p[1] - y) * line.dx);
    const limit = Math.max(1, 2 * [...keep].map(off).sort((m, n) => m - n)[keep.length >> 1]);
    keep = keep.filter((p) => off(p) <= limit);
  }
  return line;
}
function meet(a: Line, b: Line): Point {
  const d = a.dx * b.dy - a.dy * b.dx, t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / d;
  return [a.x + a.dx * t, a.y + a.dy * t];
}

/** Give it a small copy of the photo, about 800 pixels on the long side. */
export function findCard(p: Picture): Found {
  const { w, h } = p, tries = (["yellow", "blue"] as const).map((colour) => ({ colour, ...patch(p, colour) }));
  const { mask, size, colour } = tries[0].size >= tries[1].size ? tries[0] : tries[1];
  if (size < 0.12 * w * h) return { ok: false, why: "none" };
  const edge: Point[] = [];
  let onFrame = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask[y * w + x]) continue;
    if (x < 2 || y < 2 || x > w - 3 || y > h - 3) onFrame++;
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1 || !mask[y * w + x - 1] || !mask[y * w + x + 1] || !mask[(y - 1) * w + x] || !mask[(y + 1) * w + x]) edge.push([x, y]);
  }
  let q = hull(edge);
  // Drop the corner that adds least until four are left.
  while (q.length > 4) {
    let least = 0, small = Infinity;
    q.forEach((b, i) => { const t = area([q[(i + q.length - 1) % q.length], b, q[(i + 1) % q.length]]); if (t < small) { small = t; least = i; } });
    q = q.filter((_, i) => i !== least);
  }
  if (q.length < 4) return { ok: false, why: "shape" };
  const sides = q.map((a, i) => {
    const b = q[(i + 1) % 4], len = dist(a, b);
    const near = edge.filter((e) => {
      const t = ((e[0] - a[0]) * (b[0] - a[0]) + (e[1] - a[1]) * (b[1] - a[1])) / (len * len);
      return t > 0.06 && t < 0.94 && Math.abs(cross(a, b, e)) / len < 0.03 * Math.max(w, h);
    });
    return fit(near, a, b);
  });
  const corners = sides.map((s, i) => meet(sides[(i + 3) % 4], s));
  const full = area(corners);
  if (corners.some((c) => !Number.isFinite(c[0] + c[1]) || c[0] < -0.03 * w || c[1] < -0.03 * h || c[0] > 1.03 * w || c[1] > 1.03 * h)) return { ok: false, why: "shape" };
  if (size / full < 0.82 || size / full > 1.1) return { ok: false, why: "shape" };
  const mid: Point = [corners.reduce((s, c) => s + c[0], 0) / 4, corners.reduce((s, c) => s + c[1], 0) / 4];
  const round = [...corners].sort((a, b) => Math.atan2(a[1] - mid[1], a[0] - mid[0]) - Math.atan2(b[1] - mid[1], b[0] - mid[0]));
  const first = round.reduce((k, c, i) => (c[0] + c[1] < round[k][0] + round[k][1] ? i : k), 0);
  return { ok: true, colour, cut: onFrame > 0.01 * (w + h), quad: [0, 1, 2, 3].map((i) => round[(first + i) % 4]) as Quad };
}

/** Width and height in the same turn as the photo, and how far the shape is from the card size given. */
export function turnTo(quad: Quad, long: number, short: number) {
  const wide = (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2, tall = (dist(quad[1], quad[2]) + dist(quad[0], quad[3])) / 2;
  const [w, h] = wide >= tall ? [long, short] : [short, long];
  return { w, h, off: Math.abs(Math.log(wide / tall / (w / h))), pxPerMm: Math.sqrt(area(quad) / (w * h)) };
}

/** Numbers that send a point on the flat card (0 to w, 0 to h) to the photo. */
export function toPhoto(quad: Quad, w: number, h: number): number[] {
  const from: Quad = [[0, 0], [w, 0], [w, h], [0, h]];
  const A = from.flatMap(([x, y], i) => { const [u, v] = quad[i]; return [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]; });
  for (let c = 0; c < 8; c++) {
    let best = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[best][c])) best = r;
    [A[c], A[best]] = [A[best], A[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((row, i) => row[8] / row[i]);
}

/** Lays the card flat at the size asked for. Shrinks by averaging, so small insects don't vanish. */
export function flatten(p: Picture, quad: Quad, w: number, h: number): Picture {
  const k = toPhoto(quad, w, h), out = new Uint8Array(w * h * 3);
  const steps = Math.min(4, Math.max(1, Math.round(Math.sqrt(area(quad) / (w * h)))));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let r = 0, g = 0, b = 0;
    for (let j = 0; j < steps; j++) for (let i = 0; i < steps; i++) {
      const X = x + (i + 0.5) / steps, Y = y + (j + 0.5) / steps, z = k[6] * X + k[7] * Y + 1;
      const u = Math.min(p.w - 1.001, Math.max(0, (k[0] * X + k[1] * Y + k[2]) / z - 0.5)), v = Math.min(p.h - 1.001, Math.max(0, (k[3] * X + k[4] * Y + k[5]) / z - 0.5));
      const u0 = u | 0, v0 = v | 0, fu = u - u0, fv = v - v0, at = 3 * (v0 * p.w + u0), dn = at + 3 * p.w;
      const a = (1 - fu) * (1 - fv), c = fu * (1 - fv), d = (1 - fu) * fv, e = fu * fv;
      r += a * p.data[at] + c * p.data[at + 3] + d * p.data[dn] + e * p.data[dn + 3];
      g += a * p.data[at + 1] + c * p.data[at + 4] + d * p.data[dn + 1] + e * p.data[dn + 4];
      b += a * p.data[at + 2] + c * p.data[at + 5] + d * p.data[dn + 2] + e * p.data[dn + 5];
    }
    const o = 3 * (y * w + x), s = steps * steps;
    out[o] = r / s; out[o + 1] = g / s; out[o + 2] = b / s;
  }
  return { w, h, data: out };
}

/**
 * How soft the card's own edge is, in millimetres. Works on a card with no insects at all,
 * where there is nothing else to judge sharpness by.
 */
export function edgeBlur(p: Picture, quad: Quad, pxPerMm: number): number {
  const sides: number[] = [];
  const reach = Math.max(6, Math.round(1.5 * pxPerMm));
  for (let s = 0; s < 4; s++) {
    const widths: number[] = [];
    const a = quad[s], b = quad[(s + 1) % 4], len = dist(a, b), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
    for (let t = 0.1; t < 0.9; t += 0.01) {
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, line: number[] = [];
      for (let d = -reach; d <= reach; d++) {
        const X = Math.round(x + nx * d), Y = Math.round(y + ny * d);
        if (X < 0 || Y < 0 || X >= p.w || Y >= p.h) { line.length = 0; break; }
        // Yellow against anything else shows best as red plus green minus blue. Blue cards turn the sign.
        const o = 3 * (Y * p.w + X);
        line.push(p.data[o] + p.data[o + 1] - 2 * p.data[o + 2]);
      }
      if (line.length < 5) continue;
      const step = Math.max(...line) - Math.min(...line);
      let steep = 0;
      for (let i = 2; i < line.length; i++) steep = Math.max(steep, Math.abs(line[i] - line[i - 2]) / 2);
      if (step > 90) widths.push(step / steep);
    }
    if (widths.length >= 10) sides.push(widths.sort((m, n) => m - n)[widths.length >> 2]);
  }
  if (!sides.length) return 0;
  // A hand that moved sideways softens only two of the four sides, so take the second softest. One odd side doesn't count.
  sides.sort((m, n) => m - n);
  return sides[Math.max(0, sides.length - 2)] / pxPerMm;
}
