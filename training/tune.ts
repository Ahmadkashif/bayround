/** node training/tune.ts COUNTS.json   Tries every score limit and smallest gap on the tuning photos. */
import { readFileSync } from "node:fs";
type M = { kind: string; x: number; y: number; score: number };
const rows = (JSON.parse(readFileSync(process.argv[2], "utf8")) as { set: string; marks?: M[]; truth: M[] }[]).filter((r) => r.marks);
const REACH: Record<string, number> = { whitefly: 1, mirid: 2.5 };
const thin = (m: M[], gap: number) => { const k: M[] = []; for (const a of m.toSorted((a, b) => b.score - a.score)) if (!k.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < gap)) k.push(a); return k; };
function match(m: M[], t: M[], reach: number) { const p = m.flatMap((a, i) => t.map((b, j) => ({ i, j, d: Math.hypot(a.x - b.x, a.y - b.y) }))).filter((x) => x.d <= reach).sort((a, b) => a.d - b.d), A = new Set(), B = new Set(); for (const x of p) if (!A.has(x.i) && !B.has(x.j)) { A.add(x.i); B.add(x.j); } return A.size; }
for (const [kind, sets, gaps] of [["whitefly", ["wageningen", "pisa"], [0.45, 0.9, 1.1]], ["mirid", ["wageningen"], [1.6]]] as const)
  for (const gap of gaps) for (let least = 0.18; least < 0.4; least += 0.02) {
    const line = sets.map((set) => { let r = 0, n = 0, t = 0, off = 0; const mine = rows.filter((x) => x.set === set); for (const x of mine) { const m = thin(x.marks!.filter((a) => a.kind === kind && a.score >= least), gap), y = x.truth.filter((a) => a.kind === kind); r += match(m, y, REACH[kind]); n += m.length; t += y.length; off += Math.abs(m.length - y.length); } return `${set} p ${(r / n).toFixed(3)} r ${(r / t).toFixed(3)} f1 ${((2 * r) / (n + t)).toFixed(3)} off ${(off / mine.length).toFixed(1)}`; });
    console.log(kind, "gap", gap, "least", least.toFixed(2), line.join(" | "));
  }
