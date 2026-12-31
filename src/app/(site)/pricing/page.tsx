import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
export const metadata: Metadata = { title: "Pricing", description: "Bayround costs $29, $59 or $99 a month, by the number of sticky cards in your round. Free for 42 days.", alternates: { canonical: "/pricing" } };
export default function Page() {
  return (
    <div className="wrap stack head" style={{ gap: "2rem" }}>
      <div className="stack"><h1>Pay by the number of cards you hang</h1><p>One price for the whole site. Every plan has every feature. US dollars, before tax, billed monthly.</p></div>
      <ul className="plans" style={{ width: "100%" }}>{product.plans.map((p) => (
        <li key={p.id}><h2>{p.name}</h2><p><b>${p.monthly}</b> a month</p><ul><li>Up to {p.limits.cards} cards</li><li>Up to {p.limits.members} people</li><li>{p.limits.storageMb / 1000} GB of card photos</li></ul></li>))}</ul>
      <p><Link className="button main" href="/sign-up">Start free for 42 days</Link></p>
      <article className="prose" style={{ paddingTop: 0 }}>
        <h2>What do 40 cards cover?</h2>
        <p>The <a href="https://ipm-cahnr.media.uconn.edu/wp-content/uploads/sites/3216/2024/06/whitefliesghs.pdf">University of Connecticut</a> suggests about one card for every 1,000 square feet, and extra cards near doors and vents. By that rule, 40 cards cover a little under one acre.</p>
        <h2>What is in the free trial?</h2>
        <p>Everything, for up to {product.trial.limits.cards} cards and {product.trial.limits.members} people, for {product.trialDays} days. We don&apos;t ask for a payment card.</p>
        <h2>What happens when it ends?</h2>
        <p>You can still read and download all your counts. You need a plan to add new ones.</p>
        <h2>Do I have to buy your cards?</h2>
        <p>No. We don&apos;t sell cards. Use yellow cards of any brand, plain or with printed lines. On blue cards you mark the insects yourself.</p>
        <h2>Can I stop?</h2>
        <p>Yes, at the end of any month. An owner can download everything and delete the workspace without asking us.</p>
      </article>
    </div>
  );
}
