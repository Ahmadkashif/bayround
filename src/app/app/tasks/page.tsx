import type { Metadata } from "next";
import { TaskList } from "@/client/task-list";
import { loadSite, tasksOf } from "@/product/site";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "To do" };
export default async function Page() {
  const ws = await pageWorkspace(), site = loadSite(ws.id), all = tasksOf(ws.id), done = all.filter((t) => t.done_at).sort((a, b) => b.done_at!.localeCompare(a.done_at!)).slice(0, 40);
  return <><h1>To do</h1><section className="panel" aria-labelledby="open"><h2 id="open">Open</h2><TaskList tasks={all.filter((t) => !t.done_at)} site={site} place /></section>{done.length > 0 && <section className="panel" aria-labelledby="done"><h2 id="done">Done</h2><TaskList tasks={done} site={site} place /></section>}</>;
}
