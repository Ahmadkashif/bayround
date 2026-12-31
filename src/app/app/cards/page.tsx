import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Do } from "@/client/account-forms";
import { date } from "@/client/bits";
import { AddBay, AddHouse, EditBay, EditHouse, EditSpot } from "@/client/manage";
import { CARDS } from "@/engine/insects";
import { loadSite } from "@/product/site";
import { pageWorkspace } from "@/server/page";
import { usage } from "@/server/plans";

export const metadata: Metadata = { title: "Cards" };
export default async function Page() {
  const ws = await pageWorkspace(), site = loadSite(ws.id, 1), owner = ws.role === "owner", used = usage(ws.id).find((u) => u.name === "cards")!, today = new Date().toISOString().slice(0, 10);
  if (!site.houses.length) redirect("/app");
  return (
    <>
      <div className="stack"><h1>Cards</h1><p>{used.used} cards in your round. Your plan allows {used.max}.</p><p><Link className="button" href="/app/labels">Print labels to scan</Link></p></div>
      {site.houses.map((h) => (
        <section key={h.id} className="panel" aria-labelledby={h.id}>
          <h2 id={h.id}>{h.name}</h2>
          <ul className="lines">{site.bays.filter((b) => b.house_id === h.id).map((b) => {
            const spots = site.spots.filter((s) => s.bay_id === b.id), size = spots.at(-1)?.card ?? "250x100";
            return (
              <li key={b.id}><details><summary><b>{b.name}</b>{b.crop && `, ${b.crop}`}, {spots.length} {spots.length === 1 ? "card" : "cards"}</summary>
                <div className="stack" style={{ paddingTop: "1rem" }}>
                  <ul className="lines">{spots.map((s) => <li key={s.id}><details><summary>Card {s.label}, {CARDS[s.card].name}, hung {date(s.hung)}</summary><div className="stack" style={{ paddingTop: "1rem" }}><EditSpot {...s} />{owner && <Do path={`/api/spots/${s.id}`} method="DELETE" confirm={`Take card ${s.label} out of the round? Its past counts are kept.`}>Take out</Do>}</div></details></li>)}</ul>
                  {owner && <><div className="row"><Do path="/api/spots" body={{ bay_id: b.id, card: size, hung: today }}>Add a card</Do></div>
                    <EditBay id={b.id} name={b.name} crop={b.crop} /><Do path={`/api/bays/${b.id}`} method="DELETE" confirm={`Delete ${b.name} with all its counts and photos? This can't be undone.`}>Delete bay</Do></>}
                </div></details></li>);
          })}</ul>
          {owner && <><details><summary>Add a bay to {h.name}</summary><AddBay house={h.id} /></details><details><summary>Rename or delete {h.name}</summary><div className="stack"><EditHouse id={h.id} name={h.name} /><Do path={`/api/houses/${h.id}`} method="DELETE" confirm={`Delete ${h.name} with all its bays, counts and photos? This can't be undone.`}>Delete greenhouse</Do></div></details></>}
        </section>))}
      {owner && <details className="panel"><summary>Add another greenhouse</summary><AddHouse /></details>}
    </>
  );
}
