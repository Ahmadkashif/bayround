import { db } from "../server/db.ts";

/** How to count each limit of your own in product.config.ts. "members" and "storageMb" are counted already. */
export const counters: Record<string, (workspaceId: string) => number> = {
  cards: (id) => (db().prepare("select count(*) n from spot where workspace_id = ? and active = 1").get(id) as { n: number }).n,
};
