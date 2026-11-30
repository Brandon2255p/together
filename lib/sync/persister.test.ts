import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { CACHE_KEY, createPersister, type KeyValueStore } from "./persister";

function memoryStore() {
  const map = new Map<string, unknown>();
  const store: KeyValueStore = {
    get: <T,>(key: string) => Promise.resolve(map.get(key) as T | undefined),
    set: (key, value) => Promise.resolve(void map.set(key, value)),
    del: (key) => Promise.resolve(void map.delete(key)),
  };
  return { map, store };
}

const client = (n: number): PersistedClient => ({ timestamp: n, buster: "b", clientState: { queries: [], mutations: [] } });

describe("createPersister", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("saves only the last change in a burst, once the throttle passes", async () => {
    const { map, store } = memoryStore();
    const persister = createPersister(store, 1000);
    await persister.persistClient(client(1));
    await persister.persistClient(client(2));
    expect(map.has(CACHE_KEY)).toBe(false);
    await vi.advanceTimersByTimeAsync(1000);
    expect((map.get(CACHE_KEY) as PersistedClient).timestamp).toBe(2);
  });

  it("restores what was saved", async () => {
    const { store } = memoryStore();
    const persister = createPersister(store, 10);
    await persister.persistClient(client(7));
    await vi.advanceTimersByTimeAsync(10);
    expect((await persister.restoreClient())?.timestamp).toBe(7);
  });

  it("removing drops a save that's still waiting, so sign-out leaves nothing behind", async () => {
    const { map, store } = memoryStore();
    const persister = createPersister(store, 1000);
    await persister.persistClient(client(1));
    await vi.advanceTimersByTimeAsync(1000);
    await persister.persistClient(client(2));
    await persister.removeClient();
    await vi.advanceTimersByTimeAsync(1000);
    expect(map.has(CACHE_KEY)).toBe(false);
  });
});
