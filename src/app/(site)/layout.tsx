import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/client/logo";
import { Menu } from "@/client/menu";
import "@/client/site.css";

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <header className="top"><div className="in">
        <Link href="/" className="home-link" aria-label="Bayround home"><svg viewBox="0 0 32 32" width="34" height="34" aria-hidden="true"><path fill="#132b1e" fillRule="evenodd" d="M7 3h18a1.5 1.5 0 0 1 1.5 1.5v24A1.5 1.5 0 0 1 25 30H7a1.5 1.5 0 0 1-1.5-1.5v-24A1.5 1.5 0 0 1 7 3Zm9 2.2a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.800Z" /><g fill="#ffd21a"><circle cx="10.4" cy="25" r="2" /><circle cx="15.6" cy="19.8" r="2.6" /><circle cx="21.4" cy="13.7" r="3.3" /></g></svg><span style={{ font: '600 1.6rem/1 "Barlow Semi Condensed", sans-serif', marginLeft: ".5rem", color: "#132b1e" }}>Bayround</span></Link>
        <Menu><nav aria-label="Main"><Link prefetch={false} href="/how-it-works">How it works</Link><Link prefetch={false} href="/method">Accuracy</Link><Link prefetch={false} href="/pricing">Pricing</Link><Link prefetch={false} href="/help">Help</Link><Link prefetch={false} href="/sign-in">Sign in</Link></nav></Menu>
      </div></header>
      <main id="main">{children}</main>
      <footer className="foot"><div className="wrap">
        <div><Logo /><p style={{ marginTop: ".5rem" }}>Your weekly round, bay by bay.</p></div>
        <nav aria-label="More"><ul className="links"><li><Link prefetch={false} href="/how-it-works">How it works</Link></li><li><Link prefetch={false} href="/method">About the method</Link></li><li><Link prefetch={false} href="/pricing">Pricing</Link></li><li><Link prefetch={false} href="/help">Help</Link></li><li><Link prefetch={false} href="/contact">Contact</Link></li><li><Link prefetch={false} href="/privacy">Privacy</Link></li><li><Link prefetch={false} href="/terms">Terms</Link></li></ul></nav>
      </div></footer>
    </div>
  );
}
