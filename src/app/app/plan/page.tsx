import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Do } from "@/client/account-forms";
import { show } from "@/client/bits";
import { AddStep, EditStep, LineForm } from "@/client/manage";
import { COLORADO, INSECTS, UCONN } from "@/engine/insects";
import { loadSite } from "@/product/site";
import type { InsectRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Lines and plan" };
export default async function Page() {
  const ws = await pageWorkspace(), site = loadSite(ws.id, 1), owner = ws.role === "owner", rows = new Map(ws.data.list<InsectRow>("insect").map((r) => [r.key, r]));
  if (!site.houses.length) redirect("/app");
  return (
    <>
      <div className="stack"><h1>Lines and plan</h1><p>A line is the number of insects per card per week where you want to be told. There are no lines that everyone agrees on: they depend on your crop, the season and what you sell. Set your own, and move them as you learn.</p>{!owner && <p>Only owners can change this page.</p>}</div>
      {site.insects.map((i) => (
        <section className="panel" key={i.key} aria-labelledby={i.key}>
          <div className="row apart"><h2 id={i.key}>{i.name}</h2><small>{i.auto ? "Counted from the photo" : "Marked by you on the photo"}</small></div>
          {i.helper ? <p>{i.key === "mirid" && "Macrolophus and Nesidiocoris are counted together. "}These are insects you want, so they have no line. You see whether they build up.</p> : <>
            {i.start && <p>We started you at {i.start.act}. {i.start.note} Source: <a href={i.start.source.url}>{i.start.source.title}</a>, read {i.start.source.seen}.</p>}
            {i.key === "whitefly" && <p>We found no published number for whitefly that we can stand behind. The <a href={UCONN.url}>University of Connecticut</a> advises to follow the weekly trend and check leaves as well. Cards alone miss young whiteflies: <a href={COLORADO.url}>Colorado State University</a> says that the cards trap adults, and that you find the eggs and young under the leaves.</p>}
            {owner ? <LineForm path={`/api/insects/${i.row.id}`} look={i.row.look} act={i.row.act} name={i.name} /> : <p>Look closer at {show(i.row.look)}. Act at {show(i.row.act)}.</p>}
            {(["rising", "act"] as const).map((m) => (
              <section key={m} className="stack" aria-label={`${i.name}, ${m}`}>
                <h3>{m === "rising" ? "When it is rising" : "When it is over your line"}</h3>
                <ul className="lines">{site.steps.filter((s) => s.key === i.key && s.moment === m).map((s) => <li key={s.id}>{owner ? <details><summary>{s.text} <small>Within {s.days} {s.days === 1 ? "day" : "days"}</small></summary><div className="stack" style={{ paddingTop: "1rem" }}><EditStep id={s.id} text={s.text} days={s.days} /><Do path={`/api/steps/${s.id}`} method="DELETE" confirm="Delete this step?">Delete step</Do></div></details> : <span>{s.text} <small>Within {s.days} days</small></span>}</li>)}</ul>
                {owner && <details><summary>Add a step</summary><AddStep keyName={i.key} moment={m} /></details>}
              </section>))}
          </>}
          {owner && <div><Do path={`/api/insects/${i.row.id}`} method="PATCH" body={{ active: false }} confirm={`Stop following ${i.name.toLowerCase()}? Past counts are kept.`}>Stop following</Do></div>}
        </section>))}
      {owner && INSECTS.some((i) => !rows.get(i.key)?.active) && <section className="panel" aria-labelledby="off"><h2 id="off">Not followed</h2><ul className="lines">{INSECTS.filter((i) => rows.has(i.key) && !rows.get(i.key)!.active).map((i) => <li key={i.key}><div className="row apart"><span>{i.name}</span><Do path={`/api/insects/${rows.get(i.key)!.id}`} method="PATCH" body={{ active: true }}>{`Follow ${i.name.toLowerCase()}`}</Do></div></li>)}</ul></section>}
    </>
  );
}
