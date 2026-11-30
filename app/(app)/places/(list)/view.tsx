"use client";

import { PlaceFilterSheet } from "@/components/places/place-filter-sheet";
import { PlacesScreen } from "@/components/places/places-screen";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { usePlacesScreen, usePlacesViewModel, type PlacesViewData } from "./view-model";

export function PlacesView() {
  const data = usePlacesScreen();
  if (!data) return <ScreenSkeleton title="Places" segmented rows={4} />;
  return <Places data={data} />;
}

function Places({ data }: { data: PlacesViewData }) {
  const vm = usePlacesViewModel(data);
  return (
    <>
      <PlacesScreen {...vm.screen} />
      <PlaceFilterSheet {...vm.sheet} />
    </>
  );
}
