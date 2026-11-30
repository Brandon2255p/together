"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useQuery, type QueryKey } from "@tanstack/react-query";
import { notFound, useRouter } from "next/navigation";
import type { ScreenResult } from "@/lib/models";

/**
 * A screen's data, local first: what the screen showed last time (kept in IndexedDB, see query.tsx) straight away,
 * then the loader's answer once it's back. `undefined` only the very first time, before anything has loaded: show
 * the screen's skeleton.
 *
 * Nothing shows until the page has hydrated: the server's HTML is the skeleton, and the saved data can be restored
 * from IndexedDB before React gets to this screen, which would make the first render differ from the HTML.
 *
 * With nothing to show, a failed load goes to the error boundary (app/(app)/error.tsx). With something to show, the
 * screen keeps showing it (offline, say) and tries again on the next open.
 */
export function useScreen<T>(key: QueryKey, load: () => Promise<ScreenResult<T>>, options: { persist?: boolean } = {}): T | undefined {
  const router = useRouter();
  const hydrated = useSyncExternalStore(subscribeNever, () => true, () => false);
  const { data: result } = useQuery({
    queryKey: key,
    queryFn: async () => {
      const r = await load();
      if (r.error !== undefined) throw new Error(r.error);
      return r;
    },
    meta: { persist: options.persist ?? true },
    throwOnError: (_error, query) => query.state.data === undefined,
  });
  const onboarding = result?.onboarding === true;
  useEffect(() => {
    if (onboarding) router.replace("/onboarding/together");
  }, [onboarding, router]);
  if (result?.notFound) notFound();
  return hydrated ? result?.data : undefined;
}

const subscribeNever = () => () => undefined;
