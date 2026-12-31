/** Turns a checked count into the grower's own next steps, and tells the owners once. */
import { INSECTS } from "../engine/insects.ts";
import { addDays, weekOf } from "../engine/trend.ts";
import { db } from "../server/db.ts";
import { sendMail } from "../server/email.ts";
import { env } from "../server/env.ts";
import { scoped } from "../server/scoped.ts";
import { bayView, loadSite } from "./site.ts";
import type { Task } from "./types.ts";

const one = (n: number) => (Math.round(n * 10) / 10).toString();

/** Only counts a person has checked can start a task or a message, and only once half the bay's cards are in. */
export function follow(ws: string, bayId: string, day: string): { subject: string; text: string } | null {
  const site = loadSite(ws, 90), bay = site.bays.find((b) => b.id === bayId), week = weekOf(day), data = scoped(ws);
  if (!bay) return null;
  const view = bayView(site, bay, week, (r) => r.state === "checked");
  const tasks = (db().prepare("select * from task where workspace_id = ? and bay_id = ?").all(ws, bayId) as Task[]);
  const news: string[] = [];
  for (const { insect, week: w } of view.insects) {
    if (insect.helper) continue;
    const why = w.read * 2 >= view.spots.length && (w.status === "act" || w.status === "rising") ? w.status : null;
    // A corrected count can take the reason away again. Finished tasks stay.
    for (const t of tasks) if (t.week === week && t.key === insect.key && !t.done_at && t.why !== "own" && t.why !== why) data.remove("task", t.id);
    if (!why) continue;
    const lately = tasks.filter((t) => t.key === insect.key && t.why === why && t.week > addDays(week, -14) && (t.week === week || !t.done_at));
    if (!lately.length) for (const s of site.steps.filter((s) => s.key === insect.key && s.moment === why))
      data.insert("task", { bay_id: bayId, key: insect.key, week, why, text: s.text, due_on: addDays(day, s.days), level: w.level });
    const told = db().prepare("select 1 from alert where bay_id = ? and key = ? and week > ? and (status = 'act' or status = ?)").get(bayId, insect.key, addDays(week, -14), why);
    if (!told) {
      data.insert("alert", { bay_id: bayId, key: insect.key, week, status: why });
      const many = INSECTS.find((i) => i.key === insect.key)!.many, line = site.lines(bayId, insect.key).act;
      news.push(why === "act" ? `${one(w.level!)} ${many} per card per week. Your line is ${one(line!)}.` : `${one(w.level!)} ${many} per card per week, and rising faster than chance explains.`);
    }
  }
  if (!news.length) return null;
  const house = site.houses.find((h) => h.id === bay.house_id)!.name;
  return { subject: `${house}, ${bay.name}: ${view.worst!.status === "act" ? "over your line" : "rising"}`, text: `${house}, ${bay.name}\n\n${news.join("\n")}\n\nSee the cards and the next steps:\n${env.appUrl}/app/bays/${bay.id}\n\nYou get one message for each rise, not one a day.` };
}

export async function tellOwners(ws: string, mail: { subject: string; text: string } | null) {
  if (!mail || (db().prepare("select sample from workspace where id = ?").get(ws) as { sample: number }).sample) return;
  const owners = db().prepare("select u.email from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner'").all(ws) as { email: string }[];
  for (const o of owners) await sendMail({ to: o.email, ...mail });
}
