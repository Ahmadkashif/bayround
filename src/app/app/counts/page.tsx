import type { Metadata } from "next";
import Link from "next/link";
import { date } from "@/client/bits";
import { counted } from "@/engine/insects";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "All counts" };
type Row = { id: string; read_on: string; state: string; counts: string; source: string; problem: string | null; label: string; bay: string; house: string; checked_name: string | null };
const PAGE = 60;

export default async function Page({ searchParams }: PageProps<"/app/counts">) {
  const ws = await pageWorkspace(), { from } = await searchParams, skip = Math.max(0, Number(from) || 0);
  const get = (where: string, tail: string, ...more: number[]) => db().prepare(`select r.id, r.read_on, r.state, r.counts, r.source, r.problem, r.checked_name, s.label, b.name bay, h.name house from reading r join spot s on s.id = r.spot_id join bay b on b.id = s.bay_id join house h on h.id = b.house_id where r.workspace_id = ? and ${where} ${tail}`).all(ws.id, ...more) as Row[];
  const todo = get("r.state in ('check','refused')", "order by r.read_on desc, h.name, b.name, cast(s.label as integer)"), done = get("r.state in ('checked','counting')", "order by r.read_on desc, h.name, b.name, cast(s.label as integer) limit ? offset ?", PAGE + 1, skip);
  const say = (r: Row) => (r.state === "refused" ? r.problem : r.state === "counting" ? "Counting now" : Object.entries(JSON.parse(r.counts) as Record<string, number>).map(([k, n]) => counted(n, k)).join(", "));
  const line = (r: Row) => <li key={r.id}><div className="row apart"><span><Link href={`/app/counts/${r.id}`}>{r.house}, {r.bay}, card {r.label}</Link></span><small>{date(r.read_on, true)}</small></div><span>{say(r)}{r.checked_name && <small>. Checked by {r.checked_name}{r.source === "typed" && ", typed in"}</small>}</span></li>;
  return (
    <>
      <h1>Counts</h1>
      <section className="panel" aria-labelledby="todo"><h2 id="todo">To check</h2>{todo.length ? <><p>The machine counted these. Look at each photo and put right what it got wrong. Until you do, they can&apos;t start a task or send a message.</p><ul className="lines">{todo.map(line)}</ul></> : <p>Nothing to check. New photos from the walk show up here.</p>}</section>
      <section className="panel" aria-labelledby="done"><h2 id="done">Checked</h2>{done.length ? <ul className="lines">{done.slice(0, PAGE).map(line)}</ul> : <p>No checked counts here yet.</p>}
        <div className="row">{skip > 0 && <Link className="button" href={`/app/counts?from=${Math.max(0, skip - PAGE)}`}>Newer</Link>}{done.length > PAGE && <Link className="button" href={`/app/counts?from=${skip + PAGE}`}>Older</Link>}</div></section>
    </>
  );
}
