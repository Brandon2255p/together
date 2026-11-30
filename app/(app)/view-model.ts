"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { AppTab } from "@/components/layout/app-shell";
import { browserBackend } from "@/lib/backend/browser";
import { setUpPwa } from "./_lib/pwa";

const TABS: AppTab[] = ["home", "lists", "calendar", "places", "wishlist"];
/** a burst of changes (a chore and its assignees, say) becomes one refresh */
const SETTLE_MS = 400;

/**
 * Live sync: when anything in the Together changes, every screen's data is marked out of date and the open screen
 * loads it again in the background (view-models take the new data through useServerState, so open sheets stay
 * open). A tab that was in the background catches up when it's shown again.
 */
function useLiveTogether() {
  const queryClient = useQueryClient();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let missed = false;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (document.visibilityState === "hidden") {
          missed = true;
          return;
        }
        void queryClient.invalidateQueries();
      }, SETTLE_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible" && missed) {
        missed = false;
        void queryClient.invalidateQueries();
      }
    };
    const stop = browserBackend.watchTogether(refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      stop();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [queryClient]);
}

/**
 * Screens that hide the tab bar: full-screen forms (/places/new, /places/new/manual, /places/[id]/edit), and Gallery
 * and Files, which are pushed from Home's shortcuts and go back with "‹ Home".
 */
const FORMS = [/^\/places\/new(\/|$)/, /^\/places\/[^/]+\/edit$/, /^\/(files|gallery|togethers)(\/|$)/];

/** which tab the URL is under (routing stays out of the components) */
export function useAppShellViewModel() {
  useLiveTogether();
  useEffect(setUpPwa, []);
  const pathname = usePathname();
  const segment = pathname.split("/")[1] ?? "";
  const active = (TABS as string[]).includes(segment) ? (segment as AppTab) : null;
  return { active, tabBar: !FORMS.some((form) => form.test(pathname)) };
}
