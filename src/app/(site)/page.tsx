import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { Spark, State } from "@/client/bits";
import { TryCard } from "@/client/try-card";
import type { Status } from "@/engine/trend";
import { MEASURED as M, pct } from "@/product/measured";
import hero from "./hero.json";

export const metadata: Metadata = { title: { absolute: "Bayround: photograph sticky cards, see which greenhouse bay needs you" }, alternates: { canonical: "/" } };

const BAYS: { name: string; crop: string; status: Status; say: string; cards: (number | null)[]; past: number[]; level: string }[] = [
  { name: "Bay 2", crop: "Tomato", status: "act", say: "Check the leaves by tomorrow, then choose with your advisor", cards: [66, 27, 98, 21, 17], past: [3.6, 3.8, 5, 6, 8, 11, 16.8, 45.8], level: "46" },
  { name: "Bay 3", crop: "Cucumber", status: "rising", say: "At this pace, over your line in about 2 weeks", cards: [11, 14, 8, 12, 16], past: [3, 3.2, 3.4, 3.6, 3.8, 4.2, 5, 12.2], level: "12" },
  { name: "Bay 4", crop: "Sweet pepper", status: "quiet", say: "Falling, with predatory bugs building up", cards: [2, 3, 1, 2], past: [9.8, 9.5, 8.8, 7.3, 5.5, 4, 3, 2], level: "2" },
];
export default function Home() {
  return (
    <>
      <section className="hero"><div className="wrap">
        <div className="words">
          <h1>Know which bay needs you this week</h1>
          <p className="lead">Take a phone photo of each yellow sticky card. Bayround counts the whiteflies, you correct what it got wrong, and every bay gets a weekly trend and its next step.</p>
          <div className="row"><Do path="/api/sample" then="/app">Try it with sample data</Do><Link className="button main" href="/sign-up">Start free for 42 days</Link></div>
          <p>No payment card. The sample needs no account.</p>
        </div>
        <TryCard {...hero} />
      </div></section>

      <section className="wrap stack">
        <h2>One number per card won&apos;t tell you where to go</h2>
        <p>So the first screen is your bays, worst first. Each card is compared with its own past weeks, and a bay only counts as rising when the change is bigger than chance explains. You set the line where you want to act.</p>
        <ul className="bays">{BAYS.map((b) => (
          <li key={b.name} className={`bay s-${b.status}`}>
            <div className="stack" style={{ gap: ".3rem" }}><h3>{b.name}</h3><small>{b.crop}</small><State status={b.status} /><small>{b.say}</small></div>
            <ul className="hang" aria-label={`Cards in ${b.name}`}>{b.cards.map((n, i) => <li key={i}><span className={`hung ${n !== null && n >= 25 ? "over" : ""}`}>{n}<small aria-hidden="true">{i + 1}</small></span></li>)}</ul>
            <div className="facts"><Spark past={b.past} line={25} /><span><b>{b.level}</b> whiteflies per card</span></div>
          </li>))}</ul>
        <p><small>Sample data from a made-up greenhouse. The dashed red line is that grower&apos;s own act line.</small></p>
      </section>

      <section className="wrap stack">
        <h2>Your round, once a week</h2>
        <ol className="walkthrough">
          <li><img src="/home/walk.webp" srcSet="/home/walk-320.webp 320w, /home/walk.webp 640w" sizes="(max-width: 48rem) 40vw, 320px" width={320} height={640} loading="lazy" alt="The walk screen, with a Take photo button for each card in the bay" /><h3>Photograph each card</h3><p>Scan the label on the post or pick the bay. No signal? Photos wait on the phone.</p></li>
          <li><img src="/home/check.webp" srcSet="/home/check-320.webp 320w, /home/check.webp 640w" sizes="(max-width: 48rem) 40vw, 320px" width={320} height={640} loading="lazy" alt="A card photo with a blue ring around each whitefly the machine found" /><h3>Check the count</h3><p>Every insect it counted has a ring. Tap to add or take off. Your count is what stays.</p></li>
          <li><img src="/home/week.webp" srcSet="/home/week-320.webp 320w, /home/week.webp 640w" sizes="(max-width: 48rem) 40vw, 320px" width={320} height={640} loading="lazy" alt="This week's screen with the worst bay on top" /><h3>See the worst bay</h3><p>Over your line, rising, or quiet, with the card that is highest.</p></li>
          <li><img src="/home/todo.webp" srcSet="/home/todo-320.webp 320w, /home/todo.webp 640w" sizes="(max-width: 48rem) 40vw, 320px" width={320} height={640} loading="lazy" alt="The to-do screen with a task to turn over leaves near the highest card" /><h3>Do the next step</h3><p>Your own plan turns into tasks. Next week shows if they helped.</p></li>
        </ol>
      </section>

      <section className="dark"><div className="wrap stack">
        <h2>How often it is wrong</h2>
        <p className="big">On {M.wageningen.photos} photos it had never seen, it found {pct(M.wageningen.recall)} of the whiteflies, and {pct(M.wageningen.precision)} of what it marked was a whitefly.</p>
        <p>It can take glints on the glue for whiteflies. One card with a single whitefly and shiny glue got {M.cards[0][1]} marks. So it shows you which marks it is unsure of.</p>
        <p>Those are research photos of cards from tomato greenhouses, taken with a good camera. We have not yet been able to measure photos from growers&apos; phones, so check your first cards with care. That is also why a machine count can&apos;t start a task until a person has looked at it.</p>
        <p><Link href="/method">See every number, and where it fails</Link></p>
      </div></section>

      <section className="wrap stack">
        <h2>What it counts for you, and what it doesn&apos;t</h2>
        <div className="table"><table>
          <thead><tr><th scope="col">Insect</th><th scope="col">On a yellow card photo</th></tr></thead>
          <tbody>
            <tr><th scope="row">Whitefly</th><td>Counted for you. It can&apos;t tell greenhouse whitefly from tobacco whitefly.</td></tr>
            <tr><th scope="row">Predatory bugs</th><td>Macrolophus and Nesidiocoris, marked for you together. The machine is less sure of these, so it asks you to look at each one.</td></tr>
            <tr><th scope="row">Thrips, fungus gnats, shore flies, winged aphids, leafminers, parasitic wasps</th><td>You tap them on the photo or type the number. Trends, lines and tasks work the same way.</td></tr>
          </tbody></table></div>
        <p>There was no openly licensed set of thrips photos to train on and measure with, so we don&apos;t claim to count thrips.</p>
      </section>

      <section className="wrap stack">
        <h2>From $29 a month for up to 40 cards</h2>
        <p>Use it with any brand of card. The free trial runs for 42 days, because a trend needs a few weeks before it can show you anything.</p>
        <div className="row"><Link className="button main" href="/sign-up">Start free for 42 days</Link><Link className="button" href="/pricing">See plans</Link></div>
      </section>
    </>
  );
}
