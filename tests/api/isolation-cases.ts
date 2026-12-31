import { db } from "@/server/db";
import type { Person } from "./helpers";

const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"));
/** One greenhouse, bay and card with a secret name, made once for each person. */
const sites = new Map<string, Promise<{ house: string; bay: string; spot: string; insect: string; step: string }>>();
export const site = (p: Person) => {
  if (!sites.has(p.ws)) sites.set(p.ws, (async () => {
    await p.ok("POST", "/api/setup", { house: "SECRET-A house", card: "250x100", hung: "2026-01-05", insects: ["whitefly", "thrips"], bays: [{ name: "SECRET-A bay", crop: "", cards: 2 }] });
    const one = (sql: string) => (db().prepare(sql).get(p.ws) as { id: string }).id;
    return { house: one("select id from house where workspace_id = ?"), bay: one("select id from bay where workspace_id = ?"), spot: one("select id from spot where workspace_id = ? order by label"), insect: one("select id from insect where workspace_id = ?"), step: one("select id from step where workspace_id = ?") };
  })());
  return sites.get(p.ws)!;
};
let n = 0;
const typed = async (p: Person) => (await p.ok("POST", "/api/readings", { spot: (await site(p)).spot, read_on: `2026-02-${String((n++ % 27) + 1).padStart(2, "0")}`, stays: false, counts: { whitefly: 3 }, client_id: `case-${n}-abcdef` })).reading.id as string;

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => { const f = new FormData(); f.set("file", new File([png], "secret.png")); return `/api/files/${(await p.ok("POST", "/api/files", f)).file.id}`; } },
  "/api/houses/[id]": { make: async (p) => `/api/houses/${(await site(p)).house}`, change: { name: "stolen" } },
  "/api/bays/[id]": { make: async (p) => `/api/bays/${(await site(p)).bay}`, change: { name: "stolen", crop: "" } },
  "/api/spots/[id]": { make: async (p) => `/api/spots/${(await site(p)).spot}`, change: { label: "9" } },
  "/api/insects/[id]": { make: async (p) => `/api/insects/${(await site(p)).insect}`, change: { look: 1, act: 2 } },
  "/api/steps/[id]": { make: async (p) => `/api/steps/${(await site(p)).step}`, change: { text: "stolen" } },
  "/api/tasks/[id]": { make: async (p) => `/api/tasks/${(await p.ok("POST", "/api/tasks", { bay_id: (await site(p)).bay, text: "SECRET-A task", due_on: "2026-02-01" })).task.id}`, change: { done: true } },
  "/api/readings/[id]": { make: async (p) => `/api/readings/${await typed(p)}`, change: { version: 1, counts: { whitefly: 0 } } },
  "/api/readings/[id]/corners": { make: async (p) => `/api/readings/${await typed(p)}/corners`, change: { corners: [[0, 0], [1, 0], [1, 1], [0, 1]] } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/contact"];
