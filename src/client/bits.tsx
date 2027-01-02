import type { Status } from "@/engine/trend";

export const WORDS: Record<Status, string> = { act: "Over your line", rising: "Rising", look: "Look closer", early: "No trend yet", quiet: "Quiet", none: "Not counted" };
const SHAPE: Record<Status, string> = { act: "M8 1 15.5 14.500H.5Z", rising: "M2 11 7 6l3 3 4-5M10 3h4.500v4.5", look: "M8 3a5 5 0 1 0 .01 0ZM11.7 11.7 15 15", early: "M8 4v4.500l3 2M8 1.5a6.5 6.5 0 1 0 .01 0Z", quiet: "M2 8.5 6 12.5 14 3.5", none: "M3 8h10" };
export const State = ({ status, helper = false, change, level }: { status: Status; helper?: boolean; change?: string; level?: number | null }) => (
  <span className={`state s-${helper && status !== "none" ? (level === 0 ? "none" : "quiet") : status}`}>
    <svg viewBox="0 0 16 16" aria-hidden="true" fill={status === "act" && !helper ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={SHAPE[helper && level === 0 ? "none" : helper && status === "rising" ? "rising" : helper && status !== "none" ? "quiet" : status]} /></svg>
    {helper ? (status === "none" ? "Not counted" : level === 0 ? "None on the cards" : change === "up" ? "Building up" : change === "down" ? "Falling" : "Present or steady") : WORDS[status]}
  </span>
);
/** Stands beside "Over your line" or "Rising" when the checked counts alone don't say so. */
export const undecided = (n: number) => (n === 1 ? "An unchecked count decides this." : "Unchecked counts decide this.");
export const show = (n: number | null) => (n === null ? "-" : n >= 10 ? String(Math.round(n)) : (Math.round(n * 10) / 10).toString());
export const date = (d: string, year = false) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });

/** Eight weeks in a small line. The numbers beside it say the same, so it is decoration for a screen reader. */
export function Spark({ past, line }: { past: (number | null)[]; line: number | null }) {
  const top = Math.max(1, line ?? 0, ...past.map((p) => p ?? 0)) * 1.1, x = (i: number) => 4 + (i / (past.length - 1)) * 192, y = (v: number) => 44 - (v / top) * 38;
  const pts = past.flatMap((p, i) => (p === null ? [] : [[x(i), y(p)]]));
  return (
    <svg className="spark" viewBox="0 0 200 48" preserveAspectRatio="none" aria-hidden="true">
      {line !== null && <path d={`M4 ${y(line)}H196`} stroke="#a51d1a" strokeWidth="1.5" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />}
      <polyline points={pts.map((p) => p.join()).join(" ")} fill="none" stroke="#132b1e" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {pts.length > 0 && <path d={`M${pts.at(-1)!.join(" ")}h.01`} stroke="#132b1e" strokeWidth="8" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
    </svg>
  );
}
