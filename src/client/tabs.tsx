"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [["/app", "This week"], ["/app/walk", "Walk"], ["/app/tasks", "To do"], ["/app/cards", "Cards"]];
export function Tabs() {
  const at = usePathname();
  // The walk page is loaded in full, so the phone keeps a copy that opens with no signal.
  return <nav className="tabs" aria-label="Main">{TABS.map(([href, name]) => { const on = at === href || (href === "/app" && at.startsWith("/app/bays")) ? ("page" as const) : undefined; return href === "/app/walk" ? <a key={href} href={href} aria-current={on}>{name}</a> : <Link key={href} href={href} aria-current={on}>{name}</Link>; })}</nav>;
}
