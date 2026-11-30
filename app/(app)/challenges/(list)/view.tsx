"use client";

import { ChallengesScreen } from "@/components/challenges/challenges-screen";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { useChallengesScreen, useChallengesViewModel, type ChallengesViewData } from "./view-model";

export function ChallengesView() {
  const data = useChallengesScreen();
  if (!data) return <ScreenSkeleton title="Challenges" back="button" card rows={3} />;
  return <Challenges data={data} />;
}

function Challenges({ data }: { data: ChallengesViewData }) {
  const vm = useChallengesViewModel(data);
  return <ChallengesScreen {...vm} />;
}
