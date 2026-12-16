// Keeps a PDF the visitor picked before signing in, so it survives the redirect
// to Google or the trip through the magic-link email. Same browser only: a link
// opened in another browser finds nothing here.

const DB_NAME = "pedeef";
const STORE = "pending-upload";
const KEY = "file";
const MAX_AGE_MS = 60 * 60 * 1000;

type Entry = { file: File; savedAt: number };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function savePendingUpload(file: File) {
  const entry: Entry = { file, savedAt: Date.now() };
  await run("readwrite", (store) => store.put(entry, KEY));
}

export async function clearPendingUpload() {
  await run("readwrite", (store) => store.delete(KEY)).catch(() => undefined);
}

/** Returns the saved file once and removes it. Files older than an hour are dropped. */
export async function takePendingUpload(): Promise<File | null> {
  try {
    const entry = (await run("readonly", (store) => store.get(KEY))) as Entry | undefined;
    await clearPendingUpload();
    if (!entry || Date.now() - entry.savedAt > MAX_AGE_MS) return null;
    return entry.file;
  } catch {
    return null;
  }
}
