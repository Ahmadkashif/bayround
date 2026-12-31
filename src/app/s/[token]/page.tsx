import type { Metadata } from "next";
import Link from "next/link";
import { date, show, State, WORDS } from "@/client/bits";
import { Logo } from "@/client/logo";
import type { ReportBody } from "@/product/report";
import { pageShare } from "@/server/page";

export const metadata: Metadata = { title: "Weekly round", robots: "noindex" };

export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceName } = await pageShare<{ body: string }>("report", token), r = JSON.parse(row.body) as ReportBody;
  return (
    <>
      <header className="bar"><div className="in"><Link href="/" aria-label="Bayround home"><Logo light /></Link></div></header>
      <main className="page">
        <div className="stack"><h1>{workspaceName}, week of {date(r.week, true)}</h1><p>Insects per sticky card per week, as it was on {date(r.made, true)}.</p></div>
        <ul className="bays">{r.bays.map((b) => (
          <li key={`${b.house} ${b.bay}`} className={`bay s-${b.status}`}>
            <div className="stack" style={{ gap: ".3rem" }}><h2>{b.bay}</h2><small>{[b.house, b.crop].filter(Boolean).join(", ")}</small><State status={b.status} /></div>
            <div className="table"><table><thead><tr><th scope="col">Insect</th><th scope="col" className="num">Per card</th><th scope="col" className="num">Act line</th></tr></thead><tbody>{r.insects.map((i) => <tr key={i.key}><td>{i.name}</td><td className="num">{show(b.numbers[i.key]?.level ?? null)}</td><td className="num">{show(b.numbers[i.key]?.act ?? null)}</td></tr>)}</tbody></table></div>
            <small>{b.read} of {b.cards} cards counted{b.unchecked > 0 && `, ${b.unchecked} not checked by a person`}{b.hot.length > 0 && `. Highest: card ${b.hot.join(", ")}`}</small>
          </li>))}</ul>
        <section className="panel" aria-labelledby="td"><h2 id="td">To do</h2>{r.tasks.length ? <ul className="lines">{r.tasks.map((t, i) => <li key={i}><h3>{t.text}</h3><small>{t.bay}. {t.done ? `Done by ${t.done}.` : `By ${date(t.due)}.`} {t.note}</small></li>)}</ul> : <p>Nothing on the list for this week.</p>}</section>
        <p><small>{WORDS.rising} means the count went up more than chance explains, compared with the three weeks before.</small></p>
      </main>
    </>
  );
}
