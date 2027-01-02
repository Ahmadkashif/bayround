import { describe, expect, test } from "vitest";
import { countInsects, type Model, SCALE } from "@/engine/count";
import { edgeBlur, findCard, flatten, type Picture, type Quad, toPhoto, turnTo } from "@/engine/photo";

/** Paints a card with black one-inch lines on a dark green background. */
function paint(w: number, h: number, quad: Quad, colour = [235, 200, 20], extra?: (x: number, y: number) => number[] | null): Picture {
  const data = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inside = quad.every(([ax, ay], i) => { const [bx, by] = quad[(i + 1) % 4]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0; });
    data.set(extra?.(x, y) ?? (inside ? (x % 60 < 2 || y % 60 < 2 ? [30, 30, 10] : colour) : [30, 60, 35]), 3 * (y * w + x));
  }
  return { w, h, data };
}
const near = (a: Quad, b: Quad, px: number) => a.forEach((p, i) => expect(Math.hypot(p[0] - b[i][0], p[1] - b[i][1])).toBeLessThan(px));

describe("finding the card", () => {
  test("straight, tilted and seen at an angle", () => {
    for (const q of [[[100, 80], [700, 80], [700, 320], [100, 320]], [[120, 60], [690, 160], [650, 420], [80, 320]], [[150, 100], [650, 60], [700, 480], [100, 430]]] as Quad[]) {
      const f = findCard(paint(800, 540, q));
      expect(f.ok).toBe(true);
      if (f.ok) { near(f.quad, q, 5); expect(f.colour).toBe("yellow"); expect(f.cut).toBe(false); }
    }
  });
  test("a blue card is found and named", () => { const f = findCard(paint(800, 540, [[100, 80], [700, 80], [700, 420], [100, 420]], [20, 90, 220])); expect(f).toMatchObject({ ok: true, colour: "blue" }); });
  test("sunlit leaves against the edge don't move a corner", () => {
    const q: Quad = [[150, 80], [650, 80], [650, 420], [150, 420]];
    const f = findCard(paint(800, 540, q, undefined, (x, y) => (x > 645 && x < 760 && y > 60 && y < 160 && (x + y) % 30 < 14 ? [170, 200, 60] : null)));
    expect(f.ok).toBe(true); if (f.ok) near(f.quad, q, 9);
  });
  test("a card past the edge of the photo is marked as cut", () => expect(findCard(paint(800, 540, [[-50, 80], [650, 80], [650, 420], [-50, 420]]))).toMatchObject({ ok: true, cut: true }));
  test("a card that fills the photo looks the same as one with a strip missing, so the photo needs space around it", () => {
    const whole: Quad = [[0, 0], [600, 0], [600, 480], [0, 480]], past: Quad = [[0, 0], [700, 0], [700, 480], [0, 480]];
    expect(paint(600, 480, past).data).toEqual(paint(600, 480, whole).data);
    expect(findCard(paint(600, 480, whole))).toMatchObject({ ok: true, cut: true });
    expect(edgeBlur(paint(600, 480, whole), whole, 2.4)).toBe(0); // no edge in view, so sharpness can't be measured
    expect(findCard(paint(640, 520, [[20, 20], [620, 20], [620, 500], [20, 500]]))).toMatchObject({ ok: true, cut: false });
  });
  test("no card, and a card that is only a small part of the photo", () => {
    expect(findCard(paint(800, 540, [[0, 0], [0, 0], [0, 0], [0, 0]], [30, 60, 35]))).toEqual({ ok: false, why: "none" });
    expect(findCard(paint(800, 540, [[100, 100], [250, 100], [250, 200], [100, 200]]))).toEqual({ ok: false, why: "none" });
  });
  test("half a card hidden behind a leaf is not taken for a whole one", () => {
    const f = findCard(paint(800, 540, [[100, 80], [700, 80], [700, 420], [100, 420]], undefined, (x, y) => (x > 380 && y > 220 ? [30, 90, 35] : null)));
    expect(f).toEqual({ ok: false, why: "shape" });
  });
});

describe("laying it flat", () => {
  const q: Quad = [[150, 100], [650, 60], [700, 480], [100, 430]];
  test("corners go to corners", () => {
    const m = toPhoto(q, 250, 200), at = (x: number, y: number) => { const z = m[6] * x + m[7] * y + 1; return [(m[0] * x + m[1] * y + m[2]) / z, (m[3] * x + m[4] * y + m[5]) / z]; };
    ([[0, 0], [250, 0], [250, 200], [0, 200]] as const).forEach(([x, y], i) => { const p = at(x, y); expect(p[0]).toBeCloseTo(q[i][0], 6); expect(p[1]).toBeCloseTo(q[i][1], 6); });
  });
  test("the result is all card, and an upright card stays upright", () => {
    const f = flatten(paint(800, 540, q), q, 250, 200);
    let dark = 0; for (let i = 0; i < f.data.length; i += 3) if (f.data[i] < 60 && f.data[i + 1] > f.data[i] + 15) dark++;
    expect(dark / (f.w * f.h)).toBeLessThan(0.02);
    expect(turnTo([[0, 0], [100, 0], [100, 250], [0, 250]], 250, 100)).toMatchObject({ w: 100, h: 250, pxPerMm: 1 });
    expect(turnTo([[0, 0], [250, 0], [250, 200], [0, 200]], 250, 100).off).toBeGreaterThan(0.22);
  });
  test("a photo blurred sideways by a moving hand measures softer", () => {
    const sharp = paint(800, 540, [[100, 80], [700, 80], [700, 420], [100, 420]]), soft = { ...sharp, data: Uint8Array.from(sharp.data) };
    for (let y = 0; y < 540; y++) for (let x = 6; x < 794; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let k = -6; k <= 6; k++) s += sharp.data[3 * (y * 800 + x + k) + c]; soft.data[3 * (y * 800 + x) + c] = s / 13; }
    const c: Quad = [[100, 80], [700, 80], [700, 420], [100, 420]];
    expect(edgeBlur(soft, c, 2.4)).toBeGreaterThan(edgeBlur(sharp, c, 2.4));
  });
});

/** A stand-in for the trained model: any red dot is a whitefly, any blue dot is a bug, brightest in the middle. */
const dots: Model = async (x, h, w) => {
  const out = new Float32Array((2 * h * w) / 4);
  for (let y = 0; y < h / 2; y++) for (let X = 0; X < w / 2; X++) { const i = 2 * y * w + 2 * X; out[y * (w / 2) + X] = x[i]; out[(h * w) / 4 + y * (w / 2) + X] = x[i + 2 * w * h]; }
  return out;
};
const board = (w: number, h: number, at: [number, number, number][]): Picture => { const data = new Uint8Array(w * h * 3); for (const [x, y, c] of at) for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) if (x + i >= 0 && y + j >= 0 && x + i < w && y + j < h) data[3 * ((y + j) * w + x + i) + c] = Math.max(data[3 * ((y + j) * w + x + i) + c], 250 - 25 * Math.hypot(i, j)); return { w, h, data }; };

describe("counting", () => {
  test("every insect once, wherever the pieces of the card meet", async () => {
    const at: [number, number, number][] = [];
    for (let y = 20; y < 2100; y += 47) for (let x = 20; x < 1900; x += 53) at.push([x, y, (x + y) % 3 ? 0 : 2]);
    const got = await countInsects(board(1917, 2111, at), dots);
    expect(got.length).toBe(at.length);
    expect(got.filter((m) => m.kind === "mirid").length).toBe(at.filter((a) => a[2] === 2).length);
    for (const m of got.slice(0, 200)) expect(at.some(([x, y]) => Math.hypot(x / SCALE - m.x, y / SCALE - m.y) < 0.2)).toBe(true);
  });
  test("an empty card gives nothing, and an insect at the very corner counts", async () => {
    expect(await countInsects(board(500, 300, []), dots)).toEqual([]);
    expect(await countInsects(board(1400, 700, [[1, 1, 0], [1398, 698, 0]]), dots)).toHaveLength(2);
  });
  test("two marks closer than one insect's length are one", async () => {
    expect(await countInsects(board(400, 400, [[200, 200, 2], [214, 200, 2]]), dots)).toHaveLength(1);
    expect(await countInsects(board(400, 400, [[200, 200, 0], [214, 200, 0]]), dots)).toHaveLength(2);
  });
  test("a card smaller than a piece works at odd sizes", async () => { for (const [w, h] of [[1, 1], [17, 33], [1025, 15]]) await expect(countInsects(board(w, h, []), dots)).resolves.toEqual([]); });
});
