/**
 * Runs the product's own counting code over the labelled photos.
 * MODEL can also be "plain:SIZE" for the simple way (see plain.ts), SIZE in mm.
 * node training/count.ts MODEL.onnx PART OUT.json [scale factor] [blur]   (run it from the data folder)
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { countInsects, SCALE } from "../src/engine/count.ts";
import { plainMarks } from "./plain.ts";
import { edgeBlur, findCard, flatten, turnTo, type Picture, type Quad } from "../src/engine/photo.ts";

process.env.ORT_DISABLE_TELEMETRY = "1"; // read when the library loads
const ort = await import("onnxruntime-node");
const [modelPath, part, out, shrink = "1", blur = "0"] = process.argv.slice(2);
const plain = modelPath.startsWith("plain:") ? +modelPath.slice(6) : 0;
const session = plain ? null : await ort.InferenceSession.create(modelPath, { intraOpNumThreads: 2 });
const model = async (x: Float32Array<ArrayBuffer>, h: number, w: number) => (await session!.run({ photo: new ort.Tensor("float32", x, [1, 3, h, w]) })).maps.data as Float32Array;
const count = async (p: Picture) => (plain ? plainMarks(p, plain) : countInsects(p, model, low));
const split = JSON.parse(readFileSync("split.json", "utf8"));
const low = { whitefly: 0.08, mirid: 0.08 };
const rows: unknown[] = [];

/** The Wageningen photos cut the card off at both ends, so the size comes from the camera set-up: 24.5 pixels per mm. */
const W = "rev/whitefly-sticky-traps-dataset";
for (const id of split[part] as string[]) {
  const PX = 24.5, f = SCALE / PX, w = Math.round(5184 * f), h = Math.round(3456 * f);
  let im = sharp(`${W}/images/${id}.jpg`);
  if (+shrink !== 1) im = sharp(await im.resize(Math.round(w * +shrink), Math.round(h * +shrink), { fit: "fill" }).jpeg({ quality: 88 }).toBuffer());
  if (+blur) im = im.blur(+blur * PX);
  const data = new Uint8Array(await im.resize(w, h, { fit: "fill" }).removeAlpha().raw().toBuffer());
  const t = performance.now(), marks = await count({ w, h, data });
  const truth = readFileSync(`${W}/labels/${id}.txt`, "utf8").split("\n").filter(Boolean).map((l) => { const [c, x, y] = l.split(" "); return { kind: c === "2" ? "whitefly" : "mirid", x: +x * w / SCALE, y: +y * h / SCALE }; });
  rows.push({ set: "wageningen", id, marks, truth, ms: performance.now() - t });
}
/** The Pisa photos show the whole card, hanging in a greenhouse: the full path a customer's photo takes. */
const folder = part === "test" ? "test" : "train", dev = ["DSC0010", "DSC0049", "DSC0073", "DSC0362"];
const dots = readFileSync(`pst/${folder}/annotations.csv`, "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
for (const f of readdirSync(`pst/${folder}/fullFrames`)) {
  if (part !== "test" && dev.includes(f.slice(0, -4)) !== (part === "dev")) continue;
  const raw = await sharp(`pst/${folder}/fullFrames/${f}`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const big = { w: raw.info.width, h: raw.info.height, data: new Uint8Array(raw.data) }, k = 800 / Math.max(big.w, big.h);
  const small = await sharp(`pst/${folder}/fullFrames/${f}`).resize(Math.round(big.w * k), Math.round(big.h * k)).removeAlpha().raw().toBuffer();
  const found = findCard({ w: Math.round(big.w * k), h: Math.round(big.h * k), data: new Uint8Array(small) });
  if (!found.ok) { rows.push({ set: "pisa", id: f, refused: found.why }); continue; }
  const quad = found.quad.map(([x, y]) => [(x + 0.5) / k, (y + 0.5) / k]) as Quad, size = turnTo(quad, 250, 200);
  const flat = flatten(big, quad, Math.round(size.w * SCALE), Math.round(size.h * SCALE));
  const { toPhoto } = await import("../src/engine/photo.ts"), m = toPhoto(quad, size.w, size.h);
  const t = performance.now();
  const marks = (await count(flat)).map((a) => { const z = m[6] * a.x + m[7] * a.y + 1; return { ...a, x: (m[0] * a.x + m[1] * a.y + m[2]) / z / size.pxPerMm, y: (m[3] * a.x + m[4] * a.y + m[5]) / z / size.pxPerMm }; });
  const truth = dots.filter((d) => d[0] === f).map((d) => ({ kind: "whitefly", x: +d[2] / size.pxPerMm, y: +d[1] / size.pxPerMm }));
  rows.push({ set: "pisa", id: f, marks, truth, ms: performance.now() - t, pxPerMm: size.pxPerMm, off: size.off, soft: edgeBlur(big, quad, size.pxPerMm) });
}
writeFileSync(out, JSON.stringify(rows));
