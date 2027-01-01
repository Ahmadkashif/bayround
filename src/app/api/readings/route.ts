import { z } from "zod";
import { queue, resume } from "@/product/counter";
import { addReading, checkNew, sentBefore } from "@/product/readings";
import { day, notAhead, Typed } from "@/product/rules";
import { api, form } from "@/server/api";
import { saveFile } from "@/server/files";
import { Oops } from "@/server/errors";

const Photo = z.object({ spot: z.string(), read_on: day, stays: z.enum(["true", "false"]), client_id: z.string().min(8).max(64) });

/** A photo (as a form) or numbers typed in (as JSON). */
export const POST = api(async ({ ws, req, body }) => {
  resume();
  if (!(req.headers.get("content-type") ?? "").startsWith("multipart/")) {
    const t = await body(Typed);
    const before = sentBefore(ws, t.client_id);
    if (!before) notAhead(ws, t.read_on);
    return { reading: before ?? addReading(ws, t) };
  }
  const f = await form(req), file = f.get("photo");
  const p = Photo.parse({ spot: f.get("spot"), read_on: f.get("read_on"), stays: f.get("stays"), client_id: f.get("client_id") });
  const before = sentBefore(ws, p.client_id);
  if (before) return { reading: before };
  if (!(file instanceof File)) throw new Oops(400, "Choose a photo.");
  notAhead(ws, p.read_on);
  checkNew(ws, p.spot, p.read_on);
  const saved = await saveFile(ws.id, ws.userId, file, ["image/jpeg", "image/png", "image/webp"]);
  const reading = sentBefore(ws, p.client_id) ?? addReading(ws, { ...p, stays: p.stays === "true", file_id: saved.id });
  void queue(reading.id);
  return { reading };
});
