import { insect } from "@/engine/insects";
import { StepIn } from "@/product/rules";
import { api } from "@/server/api";

export const POST = api(async ({ ws, body }) => { const step = await body(StepIn); ws.record("plan step.added", insect(step.key).name, undefined, step.text); return { step: ws.data.insert("step", step) }; }, { owner: true });
