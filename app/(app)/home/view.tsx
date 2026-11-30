"use client";

import { HomeScreen } from "@/components/home/home-screen";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { useHomeScreen, useHomeViewModel, type HomeViewData } from "./view-model";

export function HomeView() {
  const data = useHomeScreen();
  if (!data) return <ScreenSkeleton card rows={3} />;
  return <Home data={data} />;
}

function Home({ data }: { data: HomeViewData }) {
  const vm = useHomeViewModel(data);
  return <HomeScreen {...vm} />;
}
