import Link from "next/link";
import type { ReactNode } from "react";
import { Symbol } from "@/client/logo";
import { SignOut } from "@/client/manage";
import { Tabs } from "@/client/tabs";
import { resume } from "@/product/counter";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace();
  const { state, trialEndsAt, billing } = standing(ws.id);
  resume();
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header className="bar">
        <div className="in">
          <Link href="/app" aria-label="Bayround, this week" style={{ display: "inline-flex" }}><Symbol size={34} ink="#132b1e" /></Link>
          <p className="site">{ws.name}</p>
          <Tabs />
          <details className="more"><summary>More</summary>
            <div>
              <Link href="/app/counts">All counts</Link><Link href="/app/plan">Lines and plan</Link><Link href="/app/labels">Print labels</Link><Link href="/app/history">History</Link><Link href="/app/settings">Workspace</Link>
              {!ws.sample && <Link href="/app/account">Account</Link>}<Link href="/help">Help</Link>{!ws.sample && <SignOut />}
            </div>
          </details>
        </div>
      </header>
      {state === "sample" && <div role="note" className="tell"><p>This is sample data from a made-up greenhouse. It is deleted after 24 hours. <Link href="/sign-up">Create an account to use your own cards</Link></p></div>}
      {state === "trial" && billing && <div role="note" className="tell"><p>Free trial until {dayOf(ws, trialEndsAt)}. <Link href="/app/settings#plan">See plans</Link></p></div>}
      {state === "ended" && <div role="note" className="tell"><p>Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p></div>}
      <main id="main" className="page">{children}</main>
    </>
  );
}
