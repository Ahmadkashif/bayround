import type { House } from "@/product/types";
import { HouseIn } from "@/product/rules";
import { api } from "@/server/api";
import { dropPhotos } from "@/product/photos";

export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<House>("house", params.id, "That greenhouse"), house = ws.data.update<House>("house", params.id, await body(HouseIn));
  ws.record("greenhouse.renamed", house.name, was.name, house.name);
  return { house };
}, { owner: true });
export const DELETE = api(({ ws, params }) => {
  const house = ws.data.get<House>("house", params.id, "That greenhouse");
  dropPhotos(ws.id, "b.house_id = ?", house.id);
  ws.data.remove("house", house.id);
  ws.record("greenhouse.deleted", house.name);
}, { owner: true });
