import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { date } from "@/client/bits";
import { CardPhoto } from "@/client/card-photo";
import { Corners, LookAgain } from "@/client/corners";
import { DatesForm, TypedForm } from "@/client/manage";
import { insect, counted } from "@/engine/insects";
import { daysBetween } from "@/engine/trend";
import { getReading, placeOf, type Reading } from "@/product/readings";
import { loadSite } from "@/product/site";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Check a count" };

export default async function Page({ params }: PageProps<"/app/counts/[id]">) {
  const ws = await pageWorkspace(), { id } = await params;
  let r: Reading;
  try { r = getReading(ws, id); } catch { notFound(); }
  const place = placeOf(r.spot_id), site = loadSite(ws.id, 1), days = Math.max(0, daysBetween(r.hung, r.read_on));
  const next = db().prepare("select id from reading where workspace_id = ? and state = 'check' and id <> ? order by read_on desc, created_at limit 1").get(ws.id, id) as { id: string } | undefined;
  const keys = new Set([...site.insects.map((i) => i.key), ...Object.keys(r.counts)]);
  const kinds = [...keys].map((k) => { const i = insect(k); return { key: i.key, name: i.name, auto: i.auto && r.machine !== null && k in r.counts, colour: i.colour }; });
  const machine = r.machine && Object.entries(r.machine).filter(([k]) => keys.has(k)).map(([k, n]) => counted(n, k)).join(", ");
  return (
    <>
      <div className="stack">
        <p><Link href={`/app/bays/${place.bay_id}`}>{place.house}, {place.bay}</Link></p>
        <h1>Card {place.label}, {date(r.read_on, true)}</h1>
        <p>{days} {days === 1 ? "day" : "days"} on the hook. {r.state === "checked" ? `Checked by ${r.checked_name}.` : r.state === "check" ? "Counted by machine. Nobody has checked it yet." : ""}{machine && ` The machine counted ${machine}.`}</p>
        {days === 0 && <p><b>This card was read on the day it was hung</b>, so it counts as one day and its weekly number can be far too high. If it was up longer, put the day right under &quot;Wrong day&quot;.</p>}
      </div>
      {r.state === "counting" && <div className="panel"><LookAgain /></div>}
      {r.state === "refused" && <div className="panel"><p role="alert">{r.problem}</p><div className="row"><a className="button main" href={`/app/walk?spot=${r.spot_id}`}>Take it again</a></div>{r.file_id && <Corners id={id} file={r.file_id} />}</div>}
      {r.source === "photo" && ["check", "checked"].includes(r.state) && <CardPhoto reading={r} kinds={kinds} next={next && r.state === "check" ? `/app/counts/${next.id}` : r.state === "check" ? `/app/bays/${place.bay_id}` : `/app/counts/${id}`} />}
      {r.source === "typed" && <section className="panel" aria-labelledby="ty"><h2 id="ty">Typed in by {r.taken_name}</h2><TypedForm id={id} version={r.version} counts={r.counts} insects={kinds} /></section>}
      <details className="panel" open={days === 0}><summary>Wrong day, or delete this count</summary><div className="stack">{r.state !== "refused" && r.state !== "counting" && <DatesForm id={id} version={r.version} hung={r.hung} read_on={r.read_on} today={site.today} />}<Do path={`/api/readings/${id}`} method="DELETE" confirm="Delete this count and its photo?" then="/app/counts">Delete count</Do></div></details>
    </>
  );
}
