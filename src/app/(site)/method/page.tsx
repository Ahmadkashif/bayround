import type { Metadata } from "next";
import Link from "next/link";
import { MEASURED as M, pct } from "@/product/measured";
export const metadata: Metadata = { title: "About the method", description: "How Bayround counts insects on sticky cards, how often it is wrong on photos it never saw, and what it can't do.", alternates: { canonical: "/method" } };

export default function Page() {
  const rows = [
    ["Whitefly, whole cards in the greenhouse", M.pisa.photos, M.pisa.whitefly, M.pisa.recall, M.pisa.precision],
    ["Whitefly, cards photographed in a lab stand", M.wageningen.photos, M.wageningen.whitefly, M.wageningen.recall, M.wageningen.precision],
    ["Predatory bugs (Macrolophus and Nesidiocoris together), lab stand", M.wageningen.photos, M.wageningen.bugs, M.wageningen.bugRecall, M.wageningen.bugPrecision],
  ] as const;
  return (
    <article className="wrap prose">
      <h1>About the method</h1>
      <p>A count is only useful if you know how wrong it can be. Here is what we measured, and what we could not.</p>

      <h2>How often it is wrong</h2>
      <p>Before we built the counter we set some photos aside. It never learned from them, and we scored them once, on {M.scored}.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Accuracy table">
        <table className="table">
          <thead><tr><th scope="col">Test</th><th scope="col">Photos</th><th scope="col">Insects</th><th scope="col">Found</th><th scope="col">Marks that were right</th></tr></thead>
          <tbody>{rows.map(([name, photos, n, found, right]) => <tr key={name}><th scope="row">{name}</th><td>{photos}</td><td>{n.toLocaleString("en")}</td><td>{pct(found)}</td><td>{pct(right)}</td></tr>)}</tbody>
        </table>
      </div>
      <p>It marks too much more often than too little. These are the eight whole cards:</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Whole cards, one by one">
        <table className="table">
          <thead><tr><th scope="col">Whiteflies counted by people</th><th scope="col">Counted by Bayround, before any check</th></tr></thead>
          <tbody>{M.cards.map(([real, got]) => <tr key={real}><td>{real.toLocaleString("en")}</td><td>{got.toLocaleString("en")}</td></tr>)}</tbody>
        </table>
      </div>
      <p><b>Shiny glue is the weak spot.</b> The first card held one whitefly, but light glinted on its glue, and it got {M.cards[0][1]} marks. Dust can do the same. Stand so that no light shines back at you from the card. Marks the counter is unsure about have a broken ring, and one button takes them all off.</p>

      <h2>Against a simpler way</h2>
      <p>We also tried a simple method that looks for pale spots. On whole cards in the greenhouse its number was off by {M.pisa.plainMiss} whiteflies on average, and ours by {M.pisa.miss}. On the clean lab photos the simple method was closer: off by {M.wageningen.plainMiss}, and ours by {M.wageningen.miss}. The simple method can&apos;t find predatory bugs.</p>

      <h2>What we have not measured</h2>
      <ul>
        <li><b>Your phone.</b> All test photos came from cameras with a good lens. Compare the first few cards with your own count.</li>
        <li><b>Your crop and region.</b> The photos come from tomato greenhouses in the Netherlands and Italy.</li>
        <li><b>Nesidiocoris on its own.</b> The test photos hold few of them, so the bug result is mostly about Macrolophus.</li>
        <li><b>Near copies.</b> The researchers photographed some cards on more than one day. We kept all photos of the same card together, but cards with fewer than five insects can&apos;t be matched that way.</li>
      </ul>

      <h2>What it can&apos;t tell apart</h2>
      <p>It can&apos;t tell greenhouse whitefly from tobacco whitefly, or Macrolophus from Nesidiocoris. It can take another fly for a predatory bug, so the app asks you to look at each one. It does not count thrips, gnats, shore flies, aphids, leafminers or wasps. Small debris and glare can look like a whitefly. That is why you see every mark, and why a machine count can&apos;t start a task until a person has checked it.</p>
      <p>Cards catch flying adults. Eggs and young whiteflies sit under the leaves, so cards never replace <a href="https://ipm-cahnr.media.uconn.edu/wp-content/uploads/sites/3216/2024/06/whitefliesghs.pdf">looking at plants</a>.</p>

      <h2 id="rising">When a bay counts as rising</h2>
      <p>We compare each card with its own past three weeks. A bay is rising when three things are true:</p>
      <ul>
        <li>The change is bigger than chance would give in about 39 of 40 steady weeks.</li>
        <li>The average is up by at least a third.</li>
        <li>The average is up by at least one insect per card.</li>
      </ul>
      <p>Few cards show little. In our simulation with about 20 whiteflies per card, a bay where the number tripled was called rising 98% of the time with eight cards, 87% with five, and only about 20% with two. A bay with one card never gets the word. These are made-up bays, so take them as a guide.</p>

      <h2>Your line is yours</h2>
      <p>There is no number that is right for every crop. Rutgers lists guides for thrips, from under 10 per card a week for sensitive crops to 40 for others, and <a href="https://plant-pest-advisory.rutgers.edu/pest-counts-action-thresholds-in-the-greenhouse">says that no thresholds are accepted everywhere</a>. So Bayround starts with no line, and you set one with your advisor.</p>

      <h2>Where the photos came from</h2>
      <ul>
        <li>Nieuwenhuizen and others, Wageningen, 2019. <a href="https://doi.org/10.4121/uuid:8b8ba63a-1010-4de7-a7fb-6f9e3baf128e">Yellow sticky trap photos</a>, public domain (CC0), with <a href="https://doi.org/10.5281/zenodo.23891420">corrected labels</a> by Nunes, Cerri, Lima and Narciso (CC BY 4.0).</li>
        <li>Ciampi and others, Pisa, 2023. <a href="https://doi.org/10.5281/zenodo.7801239">Pest sticky traps</a> (CC BY 4.0).</li>
      </ul>
      <p>We trained our own counter on them from zero. It runs on our server, and your photos go to no other company. We don&apos;t train on your photos.</p>
      <p><Link className="button main" href="/sign-up">Start free for 42 days</Link></p>
    </article>
  );
}
