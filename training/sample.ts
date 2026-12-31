/** Makes the three sample cards from tuning-set-free training photos, through the product's own counting code.
 *  node training/sample.ts   (from the product folder, after models/bayround-1.onnx is in place) */
import { readFileSync, writeFileSync } from "node:fs";
import { countPhoto } from "../src/product/counter.ts";
const out = [];
for (const f of ["DSC0007", "DSC0004", "DSC0033"]) {
  // The last photo has a strip of the card outside it, so its corners are given by hand.
  const c = await countPhoto(readFileSync(`data/pst/train/fullFrames/${f}.JPG`), "250x200", f === "DSC0033" ? [[0.007, 0], [0.965, 0], [0.99, 1], [0.007, 1]] : undefined), file = `card-${f}.jpg`;
  writeFileSync(`assets/sample/${file}`, c.jpeg);
  out.push({ file, w: c.w, h: c.h, pxPerMm: c.pxPerMm, soft: c.soft, marks: c.marks });
  console.log(f, c.counts, c.pxPerMm.toFixed(1), c.soft.toFixed(2), `${(c.jpeg.length / 1e6).toFixed(2)} MB`);
}
writeFileSync("assets/sample/sample.json", JSON.stringify(out));

// The piece of card on the home page: a window with a good number of whiteflies, straight from the counter.
import sharp from "sharp";
const W = 720, H = 540, PX = 14;
const big = await countPhoto(readFileSync("data/pst/train/fullFrames/DSC0053.JPG"), "250x200");
const flies = big.marks.filter((m) => m.k === "whitefly").map((m) => ({ x: m.x * PX, y: m.y * PX }));
let best = { n: 0, x: 0, y: 0 };
for (let y = 300; y < 200 * PX - H - 100; y += 60) for (let x = 100; x < 250 * PX - W - 100; x += 60) {
  const inside = flies.filter((f) => f.x > x + 25 && f.x < x + W - 25 && f.y > y + 25 && f.y < y + H - 25).length, edge = flies.filter((f) => f.x > x && f.x < x + W && f.y > y && f.y < y + H).length;
  if (inside === edge && inside <= 16 && inside > best.n) best = { n: inside, x, y };
}
await sharp(big.jpeg).extract({ left: best.x, top: best.y, width: W, height: H }).webp({ quality: 82 }).toFile("public/home/card.webp");
writeFileSync("src/app/(site)/hero.json", JSON.stringify({ w: W, h: H, dots: flies.filter((f) => f.x > best.x && f.x < best.x + W && f.y > best.y && f.y < best.y + H).map((f) => ({ x: Math.round(f.x - best.x), y: Math.round(f.y - best.y) })) }));
console.log("home card", best);
