import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "How it works", description: "From card photo to weekly trend per greenhouse bay: what you do, what Bayround does, and who decides.", alternates: { canonical: "/how-it-works" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>How it works</h1>
      <p>You already hang the cards and walk the bays. Bayround takes over the counting, the notebook and the comparing.</p>
      <h2>Set up once</h2>
      <p>Name your greenhouse and its bays, and say how many cards hang in each. It takes about two minutes. You can print a label with a code for each spot: scan it and the right card opens.</p>
      <h2>Walk your cards</h2>
      <p>Take one photo of each card, straight on, with all four edges in view. Stand so that no light shines back at you from the glue, because glints can be taken for whiteflies. Bayround finds the card, lays it flat and counts. If a photo is too far away or not sharp, it says so and asks for another one, rather than giving you a poor number. When it can&apos;t find the card, you can show it the four corners.</p>
      <p>Without a signal the photos stay on your phone and go up later. You can also type a number in, for example when the card is too wet to photograph.</p>
      <h2>Check what it counted</h2>
      <p>Each insect it counted has a ring on the photo. Tap a ring to take it off. Tap an insect to add it. We keep both the machine&apos;s count and yours, and who changed what.</p>
      <h2>See the week</h2>
      <p>Every count becomes insects per card per week, whatever the number of days the card was up. A card you leave hanging is counted again in full, and last time&apos;s insects are taken off.</p>
      <p>Each bay then gets one word:</p>
      <ul>
        <li><b>Over your line</b>: the bay&apos;s average reached the number you set.</li>
        <li><b>Rising</b>: clearly higher than the three weeks before, by more than chance explains.</li>
        <li><b>Look closer</b>: over your lower line, or one card is over your line on its own.</li>
        <li><b>No trend yet</b>: you have not set a line, and there are too few cards or weeks to compare.</li>
        <li><b>Quiet</b>: none of these.</li>
      </ul>
      <h2>Do the next step</h2>
      <p>Your plan says what should happen when an insect rises or goes over your line. The matching steps go on the to-do list with a date, and owners get one email. The plan starts with checks such as turning over leaves near the highest card. Which treatment or release to use is a choice for you and your advisor. Bayround never picks one.</p>
      <h2>Share it</h2>
      <p>Download the week as a PDF or a spreadsheet, or send your advisor a private link that works without an account.</p>
      <p><Link className="button main" href="/sign-up">Start free for 42 days</Link></p>
    </article>
  );
}
