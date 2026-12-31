import { db } from "../server/db.ts";
import { deleteFile } from "../server/files.ts";

/** Deleting a bay or a card must delete its photos too, not only the rows. */
export function dropPhotos(ws: string, where: "b.house_id = ?" | "b.id = ?" | "s.id = ?", id: string) {
  const files = db().prepare(`select r.file_id from reading r join spot s on s.id = r.spot_id join bay b on b.id = s.bay_id where r.workspace_id = ? and r.file_id is not null and ${where}`).all(ws, id) as { file_id: string }[];
  for (const f of files) deleteFile(ws, f.file_id);
}
