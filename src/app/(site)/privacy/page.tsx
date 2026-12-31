import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Privacy", description: "What Bayround keeps, why, and how to get it or delete it.", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>Privacy</h1>
      <p>Last changed on 31 December 2026.</p>
      <h2>What we keep</h2>
      <ul>
        <li><b>Your account</b>: name, email, and a scrambled form of your password that we can&apos;t read back.</li>
        <li><b>Your round</b>: greenhouses, bays, cards, counts, tasks, notes, and a history of who changed what.</li>
        <li><b>Card photos</b>: when a photo is counted we keep only the part that shows the card, laid flat. The original goes, with the place and time your phone wrote in it. A photo we could not count is kept as you sent it until you count it by hand, take it again or delete it.</li>
        <li><b>Sign-ins</b>: the network address and browser of each sign-in, to keep accounts safe.</li>
        <li><b>Messages</b> you send us from the contact page.</li>
      </ul>
      <h2>What we use it for</h2>
      <p>To run the service for you, to answer you and to keep it safe. We don&apos;t sell it. We don&apos;t use your photos or corrections to train our counter. If we ever want to, we will ask you first.</p>
      <h2>Who can see it</h2>
      <p>The people in your workspace. Anyone you give a share link to can see that one week, until you switch the link off or it ends. The companies that host the service, send its email and take payments handle data for us.</p>
      <h2>Cookies</h2>
      <p>One cookie keeps you signed in. We have no advertising and no visitor tracking. The Walk page also keeps your list of cards and waiting photos on your phone. Signing out removes the list. Photos that have not gone up yet stay, so you don&apos;t lose them.</p>
      <h2>How long</h2>
      <p>Until you delete it. An owner can delete a workspace and any person can delete their own account, and the data goes at once. Backups may hold it for a while longer. Sample workspaces go after 24 hours.</p>
      <h2>Your rights</h2>
      <p>You can download what we hold about you under Account, and correct or delete it. For anything else, <Link href="/contact">write to us</Link>.</p>
    </article>
  );
}
