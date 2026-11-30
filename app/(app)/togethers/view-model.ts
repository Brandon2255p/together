"use client";

import { forgetScreens, refreshScreens } from "../_lib/query";
import { loadTogethers } from "@/lib/actions/screens";
import { useScreen } from "../_lib/use-screen";
import { useEffect, useMemo, useState } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { createTogether, joinTogether, switchTogether } from "@/lib/actions/together";
import type { TogetherSummary } from "@/lib/models";
import { clusterExtent, layoutBubbles } from "@/lib/together/bubbles";
import { canAddTogether, MAX_TOGETHERS } from "@/lib/together/limits";

export function useTogethersViewModel(togethers: TogetherSummary[]) {
  const router = useRouter();
  // the layout's clock: fixed when the screen opens, so bubbles don't resize while you look
  const [now] = useState(() => Date.now());
  const bubbles = useMemo(() => layoutBubbles(togethers, now), [togethers, now]);
  const [opening, setOpening] = useState<string | null>(null);
  const [sheet, setSheet] = useState<"join" | "create" | null>(null);
  const [code, setCode] = useState("");
  const [newName, setNewName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Home is where every pick lands: load it ahead so the switch doesn't wait on it
  useEffect(() => {
    router.prefetch("/home");
  }, [router]);

  /** `switched`: the current Together changed, so what this device kept is the old one's */
  function goHome(switched: boolean) {
    if (switched) forgetScreens();
    router.push("/home");
  }

  async function pick(id: string) {
    if (opening) return;
    // answer the tap straight away (the screen shows the opening overlay), then switch and go
    setOpening(id);
    setError(null);
    if (togethers.find((t) => t.id === id)?.current) return goHome(false);
    const result = await switchTogether(id);
    if (!result.success) {
      setOpening(null);
      setError(result.error ?? "We couldn't open that Together. Try again.");
      // the camera flew in; load the list again to bring it back out
      refreshScreens();
      return;
    }
    goHome(true);
  }

  async function join() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await joinTogether(code);
    if (!result.data) {
      setPending(false);
      return setError(result.error ?? "We couldn't join that Together. Try again.");
    }
    goHome(true);
  }

  async function create() {
    if (pending) return;
    setPending(true);
    setError(null);
    const result = await createTogether(newName);
    if (!result.data) {
      setPending(false);
      return setError(result.error ?? "We couldn't make it. Try again.");
    }
    forgetScreens();
    router.push("/together");
  }

  return {
    back: "/home" as Route,
    bubbles,
    extent: clusterExtent(bubbles),
    opening,
    onPick: (id: string) => void pick(id),
    sheet,
    onSheetChange: (next: "join" | "create" | null) => {
      setError(null);
      setSheet(next);
    },
    code,
    onCodeChange: (value: string) => {
      setCode(value);
      setError(null);
    },
    onJoin: () => void join(),
    newName,
    onNewNameChange: (value: string) => {
      setNewName(value);
      setError(null);
    },
    onCreate: () => void create(),
    pending,
    error,
    atLimit: canAddTogether(togethers.length) ? null : `You can be in ${MAX_TOGETHERS} Togethers at most. Leave one to start or join another.`,
  };
}

/** your Togethers, from this device first (see useScreen) */
export function useTogethersScreen() {
  return useScreen(["togethers"], loadTogethers);
}
