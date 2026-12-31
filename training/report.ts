/** node training/report.ts COUNTS.json KIND LEVEL [KIND LEVEL...]   JSON totals for the site and the papers. */
import { readFileSync } from "node:fs";
type M = { kind: string; x: number; y: number; score: number };
const rows = JSON.parse(readFileSync(process.argv[2], "utf8")) as { set: string; id: string; refused?: string; marks?: M[]; truth?: M[] }[];
const REACH: Record<string, number> = { whitefly: 1, mirid: 2.5 };
for (let a = 3; a < process.argv.length; a += 2) for (const set of ["wageningen", "pisa"]) {
  const kind = process.argv[a], least = +process.argv[a + 1], mine = rows.filter((r) => r.set === set && r.marks);
  let right = 0, marked = 0, real = 0, off = 0, bias = 0;
  for (const r of mine) {
    const m = r.marks!.filter((x) => x.kind === kind && x.score >= least), t = r.truth!.filter((x) => x.kind === kind), A = new Set(), B = new Set();
    for (const p of m.flatMap((x, i) => t.map((y, j) => ({ i, j, d: Math.hypot(x.x - y.x, x.y - y.y) }))).filter((p) => p.d <= REACH[kind]).sort((p, q) => p.d - q.d)) if (!A.has(p.i) && !B.has(p.j)) { A.add(p.i); B.add(p.j); }
    right += A.size; marked += m.length; real += t.length; off += Math.abs(m.length - t.length); bias += m.length - t.length;
  }
  const P = right / marked, R = right / real;
  console.log(JSON.stringify({ set, kind, least, photos: mine.length, refused: rows.filter((r) => r.set === set && r.refused).map((r) => `${r.id}:${r.refused}`), real, marked, precision: +P.toFixed(3), recall: +R.toFixed(3), f1: +((2 * right) / (marked + real)).toFixed(3), miss: +(off / mine.length).toFixed(1), bias: +(bias / mine.length).toFixed(1) }));
}
