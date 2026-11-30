"use client";

import { TogetherSkeleton } from "@/components/together/together-skeletons";
import { TogetherScreen } from "@/components/together/together-screen";
import type { TogetherScreenData } from "@/lib/models";
import { useTogetherScreen, useTogetherViewModel } from "./view-model";

export function TogetherView() {
  const data = useTogetherScreen();
  if (!data) return <TogetherSkeleton />;
  return <YourTogether data={data} />;
}

function YourTogether({ data }: { data: TogetherScreenData }) {
  const vm = useTogetherViewModel(data.together, data.usage);
  return <TogetherScreen {...vm} />;
}
