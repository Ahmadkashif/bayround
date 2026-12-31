import { HouseIn } from "@/product/rules";
import { api } from "@/server/api";

export const POST = api(async ({ ws, body }) => { const house = ws.data.insert<{ name: string }>("house", await body(HouseIn)); ws.record("greenhouse.added", house.name); return { house }; }, { owner: true });
