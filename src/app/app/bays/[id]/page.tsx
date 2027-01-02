import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { date, show, State, undecided } from "@/client/bits";
import { AddTask, LineForm } from "@/client/manage";
import { CheckFirst, TaskList } from "@/client/task-list";
import { TrendChart } from "@/client/trend-chart";
import { counted } from "@/engine/insects";
import { addDays, bayWeek, climbing } from "@/engine/trend";
import { bayView, checkFirst, latestWeek, loadSite, tasksOf, weeksFor } from "@/product/site";
import type { BayLine } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Bay" };
const WEEKS = 16;

export default async function Page({ params, searchParams }: PageProps<"/app/bays/[id]">) {
  const ws = await pageWorkspace(), { id } = await params, { week: asked } = await searchParams, site = loadSite(ws.id), bay = site.bays.find((b) => b.id === id);
  if (!bay) notFound();
  const week = typeof asked === "string" && /^\d{4}-\d\d-\d\d$/.test(asked) ? asked : latestWeek(site), v = bayView(site, bay, week), ids = v.spots.map((s) => s.id);
  const own = new Map(ws.data.list<BayLine>("bay_line", { where: { bay_id: id } }).map((l) => [l.key, l]));
  const tasks = tasksOf(ws.id).filter((t) => t.bay_id === id).reverse();
  const counts = site.readings.filter((r) => ids.includes(r.spot_id) && r.state !== "refused").reverse().slice(0, 40);
  const list = v.insects.map((i) => {
    const all = weeksFor(site, id, i.insect.key), lines = site.lines(id, i.insect.key);
    let points = Array.from({ length: WEEKS }, (_, n) => { const w = addDays(week, 7 * (n - WEEKS + 1)), b = bayWeek(all, w, ids, lines); return { week: w, level: b.level, read: b.read }; });
    const first = points.findIndex((p) => p.level !== null);
    points = points.slice(Math.min(WEEKS - 4, Math.max(0, first)));
    return { ...i, lines, points, any: first >= 0, first: checkFirst(site, v, week, i.insect.key), climb: climbing(i.week, points) };
  });
  const first = checkFirst(site, v, week);
  const recent = Math.max(5, v.spots.length);
  const line = (r: (typeof counts)[number]) => <li key={r.id}><div className="row apart"><Link href={`/app/counts/${r.id}`}>Card {v.spots.find((s) => s.id === r.spot_id)!.label}, {date(r.read_on)}</Link>{r.state === "check" && <small>not checked</small>}</div><small>{Object.entries(r.counts).map(([k, n]) => counted(n, k)).join(", ")}</small></li>;
  return (
    <>
      <div className="stack"><p>{site.houses.find((h) => h.id === bay.house_id)!.name}{bay.crop && `, ${bay.crop}`}</p><h1>{bay.name}</h1><p>Week of {date(week, true)}. {v.read} of {v.spots.length} cards counted.</p></div>
      <div className="two">
        <div className="stack wide">{list.map(({ insect: i, week: w, lines, points, any, first: open, climb }) => (
          <section className="panel" key={i.key} aria-labelledby={`t-${i.key}`}>
            <div className="row apart"><h2 id={`t-${i.key}`}>{i.name}</h2><State status={w.status} helper={i.helper} change={w.change} level={w.level} /></div>
            {open && <p>{undecided(open.unchecked)}</p>}
            {any ? <><p>{w.level === null ? "Not counted this week." : <><b>{show(w.level)}</b> per card per week. {w.change === "up" ? `That is ${w.ratio && w.ratio < 20 ? `${show(w.ratio)} times` : "far above"} the three weeks before, more than chance explains.` : w.change === "down" ? "That is clearly lower than the three weeks before." : w.change === "steady" ? climb ? `Higher every week since the week of ${date(climb)}, but still within chance.` : "No clear change from the three weeks before." : "One card, or no past weeks, is not enough to call a trend."}</>}{w.hot.length > 0 && ` Card ${w.hot.map((h) => v.spots.find((s) => s.id === h)!.label).join(", ")} is over your line on its own.`}</p>
              <TrendChart name={i.name} points={points} look={lines.look} act={lines.act} /></> : <p>Nobody has looked for {i.many} in this bay yet.</p>}
          </section>))}
        </div>
        <div className="stack wide">
          <section className="panel" aria-labelledby="todo"><h2 id="todo">To do here</h2>{first && <CheckFirst counts={[first]} />}{(!first || tasks.length > 0) && <TaskList tasks={tasks.slice(0, 12)} site={site} />}
            <details><summary>Add a task of your own</summary><AddTask bay={id} today={site.today} /></details></section>
          <section className="panel" aria-labelledby="cn"><h2 id="cn">Counts in this bay</h2>{counts.length ? <><ul className="lines">{counts.slice(0, recent).map(line)}</ul>{counts.length > recent && <details><summary>Older counts</summary><ul className="lines">{counts.slice(recent).map(line)}</ul></details>}</> : <p>None yet. <a href="/app/walk">Start the walk</a></p>}</section>
          {ws.role === "owner" && <details className="panel"><summary>Lines for this bay only</summary><div className="stack"><p>A sensitive crop may need lower lines than the rest of the site.</p>{list.filter((l) => !l.insect.helper).map((l) => <section key={l.insect.key} className="stack"><h3>{l.insect.name}</h3><p>{own.has(l.insect.key) ? "This bay has its own lines." : "Same as the whole site now."}</p><LineForm path="/api/lines" method="PUT" wrap={{ bay_id: id, key: l.insect.key }} look={l.lines.look} act={l.lines.act} name={l.insect.name} />{own.has(l.insect.key) && <Do path="/api/lines" method="PUT" body={{ bay_id: id, key: l.insect.key, line: null }}>Use the site lines again</Do>}</section>)}</div></details>}
        </div>
      </div>
    </>
  );
}
