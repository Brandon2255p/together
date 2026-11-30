"use client";

import { ChallengeScreen } from "@/components/challenges/challenge-screen";
import { ChallengeSkeleton } from "@/components/challenges/challenge-skeleton";
import { useChallengeScreen, useChallengeViewModel, type ChallengeViewData } from "./view-model";

export function ChallengeView({ id }: { id: string }) {
  const data = useChallengeScreen(id);
  if (!data) return <ChallengeSkeleton />;
  return <Challenge data={data} />;
}

function Challenge({ data }: { data: ChallengeViewData }) {
  const vm = useChallengeViewModel(data);
  return <ChallengeScreen {...vm} />;
}
