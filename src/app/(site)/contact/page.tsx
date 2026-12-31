import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/client/contact-form";
export const metadata: Metadata = { title: "Contact", description: "Write to Bayround with a question, a problem or a card photo it got wrong.", alternates: { canonical: "/contact" } };
export default function Page() {
  return <article className="wrap prose"><h1>Contact</h1><p>Ask a question, tell us what went wrong, or tell us which insect you need counted next. <Link href="/help">Help</Link> may have the answer already.</p><ContactForm /><p><small>We use your name and email only to answer you.</small></p></article>;
}
