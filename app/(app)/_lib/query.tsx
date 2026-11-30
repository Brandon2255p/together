"use client";

import { useState } from "react";
import { defaultShouldDehydrateQuery, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { clearLocalData, persister } from "@/lib/sync/local-data";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * One query client for the life of the tab. Screens' data is kept a week (in memory and in IndexedDB); every screen
 * still asks the server again whenever it's opened or the tab comes back to the front, and shows what it had
 * meanwhile.
 */
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        gcTime: WEEK_MS,
        retry: 1,
        refetchOnWindowFocus: true,
      },
    },
  });
}

let browserClient: QueryClient | undefined;

/** the browser's one client; on the server each render gets its own, so nothing is shared between requests */
function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient();
  return (browserClient ??= makeQueryClient());
}

/** after a change that shows on other screens too (a name, a member): they all load again when next shown */
export function refreshScreens() {
  void getQueryClient().invalidateQueries();
}

/** after switching, joining, making or leaving a Together: what this device kept belongs to the old one */
export function forgetScreens() {
  getQueryClient().clear();
  // the saved copy too, straight away: closing the tab before the next save mustn't bring the old Together back
  void forgetSaved();
}

async function forgetSaved() {
  try {
    await persister.removeClient();
  } catch {
    // the next save replaces it anyway
  }
}

/** signing out: nothing of this person's stays on the device */
export async function forgetEverything() {
  getQueryClient().clear();
  await clearLocalData();
}

/** a new build may change what a screen's data looks like, so each build starts with an empty cache */
const BUSTER = `${process.env.NEXT_PUBLIC_BUILD_ID ?? "dev"}:1`;

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(getQueryClient);
  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister,
        maxAge: WEEK_MS,
        buster: BUSTER,
        // only finished reads, and nothing a screen asked not to keep (Google's place details)
        dehydrateOptions: { shouldDehydrateQuery: (q) => defaultShouldDehydrateQuery(q) && q.meta?.persist !== false },
      }}
    >
      {children}
    </PersistQueryClientProvider>
  );
}
