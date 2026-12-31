/** node training/score.ts COUNTS.json KIND LEAST[,LEAST...]   How well the marks match the labels, at each level of sureness. */
import { readFileSync } from "node:fs";
type M = { kind: string; x: number; y: number; score: number };
type Row = { set: string; id: string; marks?: M[]; truth?: M[]; refused?: string };
const [file, kind, levels] = process.argv.slice(2), rows = JSON.parse(readFileSync(file, "utf8")) as Row[];
/** A mark is right when it is this close to a labelled insect of the same kind, in mm. One mark per insect. */
const REACH = kind === "whitefly" ? 1 : 2.5;
export function match(marks: M[], truth: M[]) {
  const pairs = marks.flatMap((m, i) => truth.map((t, j) => ({ i, j, d: Math.hypot(m.x - t.x, m.y - t.y) }))).filter((p) => p.d <= REACH).sort((a, b) => a.d - b.d);
  const a = new Set<number>(), b = new Set<number>();
  for (const p of pairs) if (!a.has(p.i) && !b.has(p.j)) { a.add(p.i); b.add(p.j); }
  return a.size;
}
for (const set of ["wageningen", "pisa"]) {
  const all = rows.filter((r) => r.set === set), mine = all.filter((r) => r.marks);
  for (const least of levels.split(",").map(Number)) {
    let right = 0, marked = 0, real = 0, off = 0, bias = 0;
    for (const r of mine) {
      const m = r.marks!.filter((x) => x.kind === kind && x.score >= least), t = r.truth!.filter((x) => x.kind === kind);
      right += match(m, t); marked += m.length; real += t.length; off += Math.abs(m.length - t.length); bias += m.length - t.length;
    }
    const p = right / marked, q = right / real;
    console.log(set, `${mine.length}/${all.length} photos`, `least ${least}`, `real ${real} marked ${marked} right ${right}`, `precision ${p.toFixed(3)} recall ${q.toFixed(3)} f1 ${((2 * p * q) / (p + q)).toFixed(3)}`, `off per photo ${(off / mine.length).toFixed(2)} bias ${(bias / mine.length).toFixed(2)}`);
  }
}
