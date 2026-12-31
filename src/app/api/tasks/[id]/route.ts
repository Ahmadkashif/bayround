import { TaskChange } from "@/product/rules";
import type { Task } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const { done, ...rest } = await body(TaskChange), was = ws.data.get<Task>("task", params.id, "That task");
  const task = ws.data.update<Task>("task", params.id, { ...rest, ...(done === undefined ? {} : done ? { done_at: new Date().toISOString(), done_name: ws.userName } : { done_at: null, done_name: null }) });
  if (done !== undefined && done !== !!was.done_at) ws.record(done ? "task.done" : "task.reopened", task.text, undefined, task.note);
  else ws.record("task.changed", task.text, was.note || was.text, task.note || task.text);
  return { task };
});
export const DELETE = api(({ ws, params }) => { ws.record("task.deleted", ws.data.remove<Task>("task", params.id, "That task").text); });
