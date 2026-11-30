"use client";

import { TogethersSkeleton } from "@/components/together/together-skeletons";
import { TogethersScreen } from "@/components/together/togethers-screen";
import type { TogetherSummary } from "@/lib/models";
import { useTogethersScreen, useTogethersViewModel } from "./view-model";

export function TogethersView() {
  const data = useTogethersScreen();
  if (!data) return <TogethersSkeleton />;
  return <Togethers togethers={data.togethers} />;
}

function Togethers({ togethers }: { togethers: TogetherSummary[] }) {
  const vm = useTogethersViewModel(togethers);
  return <TogethersScreen {...vm} />;
}
