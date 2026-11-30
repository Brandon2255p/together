import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";

/** the key-value storage the cache is saved in: IndexedDB (idb-keyval) in the browser, a Map in tests */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>;
  set(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
}

/** the IndexedDB key every screen's saved data lives under */
export const CACHE_KEY = "together-query-cache";

/**
 * Saves the query cache to `store`, at most once every `throttleMs`: the cache changes on every fetch, and the last
 * change in a burst is the one that counts. `removeClient` (sign-out) also drops a save that's still waiting.
 */
export function createPersister(store: KeyValueStore, throttleMs = 1000): Persister {
  let pending: PersistedClient | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = async () => {
    timer = null;
    const client = pending;
    pending = null;
    if (client) await store.set(CACHE_KEY, client);
  };

  return {
    persistClient(client) {
      pending = client;
      timer ??= setTimeout(() => void flush(), throttleMs);
    },
    restoreClient: () => store.get<PersistedClient>(CACHE_KEY),
    async removeClient() {
      if (timer) clearTimeout(timer);
      timer = null;
      pending = null;
      await store.del(CACHE_KEY);
    },
  };
}
