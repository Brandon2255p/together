import { del, get, set } from "idb-keyval";
import { CACHE_KEY, createPersister, type KeyValueStore } from "./persister";

// What Together keeps on this device, and how it's wiped. Browser only.

const idb: KeyValueStore = { get, set, del };

/** the query cache, saved in IndexedDB so screens open from it */
export const persister = createPersister(idb);

/** the service worker's caches of pages; the same names as in app/sw.ts */
export const PAGE_CACHES = ["pages", "pages-rsc", "pages-rsc-prefetch"];

/**
 * Forgets everything this device kept for the signed-in person: the saved screens and the cached pages. Called on
 * sign-out and on the sign-in screen, so the next person to sign in here never sees the last one's data.
 */
export async function clearLocalData() {
  try {
    await persister.removeClient();
  } catch {
    await del(CACHE_KEY).catch(() => undefined);
  }
  if (typeof caches !== "undefined") {
    await Promise.all(PAGE_CACHES.map((name) => caches.delete(name).catch(() => false)));
  }
}
