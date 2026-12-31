import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/client/account-forms";
import { Door } from "@/client/door";

export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <Door><h1>Reset your password</h1><p>Type your email and we send you a link to choose a new one.</p><ForgotForm /><p><Link href="/sign-in">Back to sign in</Link></p></Door>; }
