import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Terms", description: "The terms for using Bayround.", alternates: { canonical: "/terms" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>Terms</h1>
      <p>Last changed on 31 December 2026.</p>
      <h2>What you get</h2>
      <p>Bayround counts some insects on photos of sticky cards, keeps your counts and shows how they change. It is a tool to help you scout. It is not crop advice.</p>
      <h2>Counts can be wrong</h2>
      <p>The machine misses insects and marks things that are not insects. The <Link href="/method">method page</Link> shows how often. Check the counts and look at your plants before you act. You decide on treatments and releases, and you follow the product label and the law where you grow.</p>
      <h2>Your account</h2>
      <p>Keep your password to yourself. Owners are responsible for who they invite. Only send photos you have the right to use.</p>
      <h2>Your data</h2>
      <p>It stays yours. You let us store and process it to run the service for you. You can download it and delete it at any time. See <Link href="/privacy">privacy</Link>.</p>
      <h2>Paying</h2>
      <p>The trial is free for 42 days. Plans are billed monthly in advance and go on until you stop them. You can stop at the end of any month. If we change a price, we tell you at least 30 days before it applies to you.</p>
      <h2>Fair use</h2>
      <p>Don&apos;t try to get into other people&apos;s data, break the service or resell it without asking.</p>
      <h2>If something goes wrong</h2>
      <p>We work to keep the service running and your data safe, but we can&apos;t promise it is never down or never wrong. As far as the law allows, we are not responsible for crop losses, and what we owe you in total is limited to what you paid us in the last 12 months. Nothing here takes away rights the law gives you.</p>
      <h2>Ending</h2>
      <p>You can delete your workspace at any time. We may close an account that breaks these terms. If we ever stop the service, we give you at least 60 days to download your data.</p>
    </article>
  );
}
