import type { Metadata } from "next";
import { date } from "@/client/bits";
import { timeOf } from "@/product/clock";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "History" };
export default async function Page() {
  const ws = await pageWorkspace(), rows = history(ws.id, { count: 200 });
  const text = (s: string | null) => (s && s[0] !== "{" && s[0] !== "[" ? s : null);
  return (
    <>
      <div className="stack"><h1>History</h1><p>Who changed what. These are the last 200 changes; the export in Workspace has them all.</p></div>
      <section className="panel" aria-label="Changes"><ul className="lines">{rows.map((h) => (
        <li key={h.id}><span><b>{h.user_name}</b>: {h.action === "workspace.zone" ? "time zone changed" : h.action.replace(".", " ")}{h.subject && `, ${h.subject}`}</span>
          {(text(h.before) || text(h.after)) && <span>{text(h.before) && <>From {text(h.before)}. </>}{text(h.after) && <>{text(h.before) ? "To" : "Now"} {text(h.after)}.</>}</span>}
          <small><time dateTime={h.at}>{date(dayOf(ws, h.at), true)}, {timeOf(ws, h.at)}</time></small></li>))}</ul></section>
    </>
  );
}
