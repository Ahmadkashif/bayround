import type { Metadata } from "next";
import Link from "next/link";
import { ShareLink } from "@/client/account-forms";
import { date, show, Spark, State, undecided } from "@/client/bits";
import { SetupForm, ShareWeek } from "@/client/manage";
import { addDays, weekOf } from "@/engine/trend";
import { checkFirst, latestWeek, loadSite, siteWeek, weeksFor } from "@/product/site";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";

export const metadata: Metadata = { title: "This week" };

export default async function Page({ searchParams }: PageProps<"/app">) {
  const ws = await pageWorkspace(), site = loadSite(ws.id);
  if (!site.houses.length) return ws.role === "owner"
    ? <><div className="stack"><h1>Set up your round</h1><p>Tell us where your cards hang. It takes about two minutes, then you can take the first photo.</p></div><div className="panel"><SetupForm today={site.today} /></div></>
    : <><h1>Your round is not set up yet</h1><p>An owner of {ws.name} needs to add the bays and cards first.</p></>;
  const { week: asked } = await searchParams, thisWeek = weekOf(site.today);
  let week = latestWeek(site);
  try { if (typeof asked === "string") week = weekOf(asked); } catch { /* a broken address shows the newest week */ }
  const views = siteWeek(site, week), house = new Map(site.houses.map((h) => [h.id, h.name]));
  const unchecked = views.reduce((n, v) => n + v.unchecked, 0), read = views.reduce((n, v) => n + v.read, 0), cards = views.reduce((n, v) => n + v.spots.length, 0);
  const need = views.filter((v) => v.worst && ["act", "rising"].includes(v.worst.status)).length;
  const early = views.filter((v) => v.worst?.status === "early").length;
  const noLine = site.insects.filter((i) => !i.helper && i.row.act === null);
  const saved = ws.data.list<{ id: string }>("report", { where: { week } })[0], main = site.insects.find((i) => !i.helper);
  const rates = new Map(site.bays.map((b) => [b.id, new Map(main ? weeksFor(site, b.id, main.key).filter((s) => s.week === week).map((s) => [s.spot, s.perWeek]) : [])]));
  return (
    <>
      <div className="stack">
        <div className="row apart">
          <h1>{read === 0 ? "No cards counted yet" : need === 0 && early > 0 ? "First counts are in, no trend yet" : need === 0 ? "No bay needs you more than usual" : `${need} ${need === 1 ? "bay needs" : "bays need"} you`}</h1>
          <nav className="row" aria-label="Week"><Link className="button" href={`/app?week=${addDays(week, -7)}`}>Week before</Link>{week < thisWeek && <Link className="button" href={`/app?week=${addDays(week, 7)}`}>Week after</Link>}</nav>
        </div>
        <p>Week of {date(week, true)}. {read} of {cards} cards counted.{main && ` The number on each card is ${main.name.toLowerCase()} per week.`}</p>
        {unchecked > 0 && <p><Link className="button" href="/app/counts">{`Check ${unchecked} machine ${unchecked === 1 ? "count" : "counts"}`}</Link></p>}
        {read === 0 && <p><a className="button main" href="/app/walk">Start the walk</a></p>}
        {noLine.length > 0 && ws.role === "owner" && <p>You have no line for {noLine.map((i) => i.name.toLowerCase()).join(", ")} yet, so we can only tell you when it rises. <Link href="/app/plan">Set your lines</Link></p>}
      </div>
      <ul className="bays">
        {views.map((v) => {
          const status = v.worst?.status ?? "none", hot = new Set(v.insects.flatMap((i) => i.week.hot)), key = v.insects.find((i) => i.insect.key === main?.key), other = v.insects.filter((i) => i !== key && i.week.level !== null);
          const first = checkFirst(site, v, week);
          const act = main ? site.lines(v.bay.id, main.key).act : null;
          return (
            <li key={v.bay.id} className={`bay s-${status}`}>
              <div className="stack" style={{ gap: ".3rem" }}>
                <h2><Link href={`/app/bays/${v.bay.id}?week=${week}`}>{v.bay.name}</Link></h2>
                <small>{[house.get(v.bay.house_id), v.bay.crop].filter(Boolean).join(", ")}</small>
                <State status={status} />
                {first && <small>{undecided(first.unchecked)} <Link href={`/app/counts/${first.id}`}>Check card {first.label} first</Link></small>}
                {v.worst?.weeksToAct && <small>At this pace, over your line in about {v.worst.weeksToAct} {v.worst.weeksToAct === 1 ? "week" : "weeks"}</small>}
                {v.worst && v.worst.missing.length > 0 && v.read > 0 && <small>{v.worst.missing.length} not counted{v.worst.ratio !== null && ", filled in from past weeks"}</small>}
              </div>
              <ul className="hang" aria-label={`Cards in ${v.bay.name}`}>
                {v.spots.map((s) => {
                  const r = rates.get(v.bay.id)!.get(s.id), last = site.readings.findLast((x) => x.spot_id === s.id && weekOf(x.read_on) === week);
                  const over = hot.has(s.id) || (act !== null && r !== undefined && r >= act);
                  return <li key={s.id}>{r === undefined ? <span className="hung gone" role="img" aria-label={`Card ${s.label}: not counted`}>-<small aria-hidden="true">{s.label}</small></span>
                    : <Link className={`hung ${over ? "over" : ""} ${last?.state === "check" ? "todo" : ""}`} href={`/app/counts/${last?.id}`}><span className="hidden">{`Card ${s.label}: ${show(r)}${over ? ", over your line" : ""}${last?.state === "check" ? ", not checked yet" : ""}`}</span><span aria-hidden="true">{show(r)}</span><small aria-hidden="true">{s.label}</small></Link>}</li>;
                })}
              </ul>
              {key && <div className="facts"><Spark past={key.past} line={act} /><span><b>{show(key.week.level)}</b> {key.insect.many} per card</span>
                {other.map((o) => <small key={o.insect.key}>{show(o.week.level)} {o.insect.many}{o.insect.helper && o.week.change === "up" ? ", building up" : ""}</small>)}</div>}
            </li>
          );
        })}
      </ul>
      <p><small>Red outline: over your line. Blue dot: a machine count nobody has checked. Dashed: not counted this week.</small></p>
      {read > 0 && <section className="panel" aria-labelledby="send">
        <h2 id="send">Share this week</h2>
        <div className="row"><a className="button" href={`/api/report?week=${week}&as=pdf`} download>Report as PDF</a><a className="button" href={`/api/report?week=${week}&as=xlsx`} download>Spreadsheet</a></div>
        {!ws.sample && (saved ? <><p>A page your advisor can open without an account. It shows the week as it was when you made it.</p><ShareLink kind="report" id={saved.id} link={getShare(ws, "report", saved.id)} /></> : <ShareWeek week={week} />)}
      </section>}
    </>
  );
}
