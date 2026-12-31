import { changeReading, getReading, removeReading } from "@/product/readings";
import { ReadingChange } from "@/product/rules";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => ({ reading: getReading(ws, params.id) }));
export const PATCH = api(async ({ ws, params, body }) => ({ reading: changeReading(ws, params.id, await body(ReadingChange)) }));
export const DELETE = api(({ ws, params }) => removeReading(ws, params.id));
