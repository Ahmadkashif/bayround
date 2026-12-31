import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/client/account-forms";
import { Door } from "@/client/door";

export const metadata: Metadata = { title: "Create account" };
export default function Page() {
  return <Door><h1>Create your account</h1><p>Free for 42 days, for up to 60 cards. No card number needed.</p><SignUpForm /><p><small>By creating an account you agree to the <Link href="/terms">terms</Link> and the <Link href="/privacy">privacy page</Link>.</small></p><p>Have an account? <Link href="/sign-in">Sign in</Link></p></Door>;
}
