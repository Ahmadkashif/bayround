import Link from "next/link";
import { insect } from "@/engine/insects";
import { weekOf } from "@/engine/trend";
import { bayWeek } from "@/engine/trend";
import { type Site, weeksFor } from "@/product/site";
import type { Task } from "@/product/types";
import { Do } from "./account-forms";
import { date, show } from "./bits";
import { TaskDone } from "./manage";

/** Takes the place of "Nothing to do" when a bay's word hangs on counts nobody has checked. */
export const CheckFirst = ({ counts }: { counts: { id: string; label: string; read_on: string; place?: string }[] }) => (
  <p><b>Check {counts.length === 1 ? "this count" : "these counts"} first:</b> {counts.map((c, i) => <span key={c.id}>{i > 0 && "; "}<Link href={`/app/counts/${c.id}`}>{c.place && `${c.place}, `}Card {c.label}, {date(c.read_on)}</Link></span>)}. Your plan starts only from counts that a person has checked.</p>
);

/** What the count was when the task began and what it is now, so the grower sees if it helped. */
function since(t: Task, site: Site) {
  if (!t.key || t.level === null || !t.done_at) return null;
  const all = weeksFor(site, t.bay_id, t.key), last = all.map((s) => s.week).sort().at(-1);
  if (!last || last <= weekOf(site.dayOf(t.done_at))) return "The next count will show if it helped.";
  const now = bayWeek(all, last, site.spots.filter((s) => s.bay_id === t.bay_id).map((s) => s.id), { look: null, act: null }).level;
  return `${insect(t.key).name} per card per week: ${show(t.level)} then, ${show(now)} in the week of ${date(last)}.`;
}
export function TaskList({ tasks, site, place = false }: { tasks: Task[]; site: Site; place?: boolean }) {
  if (!tasks.length) return <p>Nothing to do. Tasks from your plan show up here when a bay is rising or over your line.</p>;
  return (
    <ul className="lines">{tasks.map((t) => {
      const bay = site.bays.find((b) => b.id === t.bay_id)!, after = since(t, site);
      return (
        <li key={t.id}>
          <h3>{t.text}</h3>
          <small>{place && <><Link href={`/app/bays/${bay.id}`}>{site.houses.find((h) => h.id === bay.house_id)!.name}, {bay.name}</Link>. </>}{t.key && `${insect(t.key).name} ${t.why === "act" ? "over your line" : "rising"}, week of ${date(t.week)}. `}{t.done_at ? `Done by ${t.done_name}, ${date(site.dayOf(t.done_at))}.` : <b>{t.due_on < site.today ? "Was due" : "By"} {date(t.due_on)}.</b>}</small>
          {t.done_at && t.note && <p>{t.note}</p>}
          {after && <p>{after}</p>}
          <TaskDone id={t.id} note={t.note} done={!!t.done_at} />
          {t.why === "own" && !t.done_at && <Do path={`/api/tasks/${t.id}`} method="DELETE" confirm="Delete this task?">Delete task</Do>}
        </li>
      );
    })}</ul>
  );
}
