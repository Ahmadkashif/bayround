import { insect } from "@/engine/insects";
import { StepIn } from "@/product/rules";
import type { Step } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const was = ws.data.get<Step>("step", params.id, "That step"), step = ws.data.update<Step>("step", params.id, await body(StepIn.pick({ text: true, days: true }).partial()));
  ws.record("plan step.changed", insect(step.key).name, was.text, step.text);
  return { step };
}, { owner: true });
export const DELETE = api(({ ws, params }) => { const s = ws.data.remove<Step>("step", params.id, "That step"); ws.record("plan step.deleted", insect(s.key).name, s.text); }, { owner: true });
