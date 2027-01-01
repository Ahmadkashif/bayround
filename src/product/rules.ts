/** What the browser may send. */
import { z } from "zod";
import { CARDS, INSECTS } from "../engine/insects.ts";
import { addDays } from "../engine/trend.ts";
import { Oops } from "../server/errors.ts";
import type { Counts, Dot } from "./types.ts";
import { today } from "../server/zone.ts";

const name = (what: string) => z.string().trim().min(1, `Give the ${what} a name`).max(60);
export const day = z.string().refine((d) => { try { addDays(d, 0); return true; } catch { return false; } }, "Choose a date");
/** Nobody can write down a day that has not come yet where the cards hang. */
export function notAhead(ws: { id: string }, ...days: string[]) { const last = today(ws); if (days.some((d) => d > last)) throw new Oops(400, "This date is in the future"); }
export const Card = z.enum(Object.keys(CARDS) as [string, ...string[]]);
export const Key = z.enum(INSECTS.map((i) => i.key) as [string, ...string[]]);
const line = z.number().positive("A line must be more than 0").max(100_000).nullable();
export const LinePair = z.object({ look: line, act: line }).refine((l) => l.look === null || l.act === null || l.look <= l.act, "The first line can't be higher than the act line");

export const Setup = z.object({
  house: name("greenhouse"), card: Card, hung: day, insects: z.array(Key).min(1, "Choose at least one insect"),
  bays: z.array(z.object({ name: name("bay"), crop: z.string().trim().max(60).default(""), cards: z.number().int().min(1).max(100) })).min(1, "Add at least one bay").max(60),
});
export const HouseIn = z.object({ name: name("greenhouse") });
export const BayIn = z.object({ house_id: z.string(), name: name("bay"), crop: z.string().trim().max(60).default(""), cards: z.number().int().min(0).max(100).default(0), card: Card, hung: day });
export const BayChange = z.object({ name: name("bay"), crop: z.string().trim().max(60) }).partial();
export const SpotIn = z.object({ bay_id: z.string(), card: Card, hung: day });
export const SpotChange = z.object({ label: name("card").max(20), card: Card, hung: day }).partial();
export const StepIn = z.object({ key: Key, moment: z.enum(["rising", "act"]), text: z.string().trim().min(3, "Say what to do").max(400), days: z.number().int().min(0).max(30) });
export const TaskIn = z.object({ bay_id: z.string(), text: z.string().trim().min(3, "Say what to do").max(400), due_on: day });
export const TaskChange = z.object({ done: z.boolean(), note: z.string().trim().max(1000), text: z.string().trim().min(3).max(400), due_on: day }).partial();

const count = z.number().int("Use a whole number").min(0).max(20_000);
export const CountsIn = z.partialRecord(Key, count).transform((v) => v as Counts);
export const Typed = z.object({ spot: z.string(), read_on: day, stays: z.boolean().default(false), counts: CountsIn, note: z.string().trim().max(1000).default(""), client_id: z.string().min(8).max(64) })
  .refine((t) => Object.keys(t.counts).length > 0, "Type at least one number");
export const DotIn = z.object({ k: Key, x: z.number().min(0).max(1000), y: z.number().min(0).max(1000), s: z.number().optional(), by: z.enum(["m", "p"]), gone: z.literal(1).optional() });
export const ReadingChange = z.object({
  version: z.number().int(), marks: z.array(DotIn).max(30_000).optional(),
  /** Insects seen but not placed on the photo. Can be negative, to take some off without finding them. */
  extra: z.partialRecord(Key, z.number().int().min(-20_000).max(20_000)).transform((v) => v as Counts).optional(),
  counts: CountsIn.optional(),
  /** Hand-counted insects the person looked for. The others stay "not looked for". */
  looked: z.array(Key).optional(),
  checked: z.boolean().optional(), read_on: day.optional(), hung: day.optional(), note: z.string().trim().max(1000).optional(),
});

/** The numbers behind the trend always come from the marks here, never from a sum the browser did. */
export function sum(marks: Dot[], extra: Counts, looked: Iterable<string>): Counts {
  const out: Counts = Object.fromEntries([...looked].map((k) => [k, 0]));
  for (const m of marks) if (!m.gone) out[m.k] = (out[m.k] ?? 0) + 1;
  for (const [k, n] of Object.entries(extra)) if (n) out[k] = (out[k] ?? 0) + n;
  for (const [k, n] of Object.entries(out)) if (n < 0) throw new Oops(400, `The count for ${INSECTS.find((i) => i.key === k)!.name.toLowerCase()} can't go below 0.`);
  return out;
}
