import Link from "next/link";
import { Door } from "@/client/door";
export default function NotFound() {
  return <Door><h1>This page does not exist</h1><p>The address may be mistyped, or the thing it showed was deleted.</p><p><Link className="button main" href="/app">Go to your bays</Link> <Link className="button" href="/">Home page</Link></p></Door>;
}
