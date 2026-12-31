import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./logo";
/** The frame around sign-in, sign-up and the pages next to them. */
export const Door = ({ children }: { children: ReactNode }) => <div className="door"><header><Link href="/" aria-label="Bayround home" style={{ textDecoration: "none", display: "inline-flex" }}><Logo /></Link></header><main>{children}</main></div>;
