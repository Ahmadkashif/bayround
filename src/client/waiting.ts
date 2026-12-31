"use client";
/** Photos that wait on the phone until there is a signal. Kept in the browser's own database. */
export type Waiting = { id: string; workspace: string; spot: string; read_on: string; stays: boolean; photo?: Blob; counts?: Record<string, number>; error?: string };

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open("bayround", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("waiting", { keyPath: "id" });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  try { return await new Promise<T>((ok, no) => { const t = d.transaction("waiting", mode), r = f(t.objectStore("waiting")); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
}
export const put = (w: Waiting) => run("readwrite", (s) => s.put(w));
export const drop = (id: string) => run("readwrite", (s) => s.delete(id));
export const list = (workspace: string) => run<Waiting[]>("readonly", (s) => s.getAll()).then((all) => all.filter((w) => w.workspace === workspace));
/** On sign-out or when the session ended: the next person on this phone sees nothing. */
export async function forgetPages() {
  try { localStorage.removeItem("round"); for (const k of await caches.keys()) await caches.delete(k); } catch { /* storage switched off */ }
}

/** Big photos are made smaller on the phone, so they go up on a weak signal and fit the limit. */
export async function lighter(f: File): Promise<Blob> {
  if (f.size < 9e6) return f;
  const b = await createImageBitmap(f), k = Math.min(1, 5000 / Math.max(b.width, b.height)), c = document.createElement("canvas");
  c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
  c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
  return new Promise((ok) => c.toBlob((x) => ok(x ?? f), "image/jpeg", 0.92));
}
