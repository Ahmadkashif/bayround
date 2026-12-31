import type { Metadata } from "next";
import qrcode from "qrcode-generator";
import { Print } from "@/client/manage";
import { loadSite } from "@/product/site";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Print labels" };
function Code({ text }: { text: string }) {
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label="Code to scan"><path fill="#fff" d={`M-2-2h${n + 4}v${n + 4}h-${n + 4}z`} /><path fill="#000" d={d} /></svg>;
}
export default async function Page() {
  const ws = await pageWorkspace(), site = loadSite(ws.id, 1);
  return (
    <>
      <div className="stack noprint"><h1>Print labels</h1><p>Put one label where each card hangs, on the post or wire, not on the card. Point your phone camera at the code and the right card opens, ready for its photo.</p><div><Print /></div></div>
      <ul className="labels">{site.bays.flatMap((b) => site.spots.filter((s) => s.bay_id === b.id).map((s) => <li key={s.id}><Code text={`${env.appUrl}/app/walk?spot=${s.id}`} /><div><h2>Card {s.label}</h2><p>{site.houses.find((h) => h.id === b.house_id)!.name}<br />{b.name}</p></div></li>))}</ul>
    </>
  );
}
