import { dropPhotos } from "@/product/photos";
import { BayChange } from "@/product/rules";
import type { Bay } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<Bay>("bay", params.id, "That bay"), bay = ws.data.update<Bay>("bay", params.id, await body(BayChange));
  ws.record("bay.changed", bay.name, `${was.name}, ${was.crop}`, `${bay.name}, ${bay.crop}`);
  return { bay };
}, { owner: true });
export const DELETE = api(({ ws, params }) => {
  const bay = ws.data.get<Bay>("bay", params.id, "That bay");
  dropPhotos(ws.id, "b.id = ?", bay.id);
  ws.data.remove("bay", bay.id);
  ws.record("bay.deleted", bay.name);
}, { owner: true });
