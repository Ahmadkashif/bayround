import type { Metadata } from "next";
import { CheckFirst, TaskList } from "@/client/task-list";
import { checkFirst, latestWeek, loadSite, siteWeek, tasksOf } from "@/product/site";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "To do" };
export default async function Page() {
  const ws = await pageWorkspace(), site = loadSite(ws.id), all = tasksOf(ws.id), done = all.filter((t) => t.done_at).sort((a, b) => b.done_at!.localeCompare(a.done_at!)).slice(0, 40);
  const open = all.filter((t) => !t.done_at), week = latestWeek(site);
  const first = siteWeek(site, week).flatMap((v) => { const c = checkFirst(site, v, week); return c ? [{ ...c, place: `${site.houses.find((h) => h.id === v.bay.house_id)!.name}, ${v.bay.name}` }] : []; });
  return <><h1>To do</h1><section className="panel" aria-labelledby="open"><h2 id="open">Open</h2>{first.length > 0 && <CheckFirst counts={first} />}{(!first.length || open.length > 0) && <TaskList tasks={open} site={site} place />}</section>{done.length > 0 && <section className="panel" aria-labelledby="done"><h2 id="done">Done</h2><TaskList tasks={done} site={site} place /></section>}</>;
}
