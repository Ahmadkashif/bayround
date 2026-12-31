import { z } from "zod";
import { queue } from "@/product/counter";
import { setCorners } from "@/product/readings";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";

const point = z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]);
/** Top left, top right, bottom right, bottom left, as fractions of the photo. */
export const PUT = api(async ({ ws, params, body }) => {
  const { corners } = await body(z.object({ corners: z.array(point).length(4) }));
  // Every turn must go the same way, or the shape is folded over itself.
  const turns = corners.map((a, i) => { const b = corners[(i + 1) % 4], c = corners[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); });
  if (turns.some((t) => t < 0.001)) throw new Oops(400, "Put each handle on its own corner of the card.");
  setCorners(ws, params.id, corners);
  void queue(params.id);
});
