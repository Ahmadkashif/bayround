"use client";
import { Door } from "@/client/door";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Door><h1>This page did not load</h1><p>Everything you saved is still there. Photos you took without a signal are still on your phone.</p><p><button className="button main" type="button" onClick={reset}>Try again</button></p></Door>;
}
