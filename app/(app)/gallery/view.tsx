"use client";

import { GallerySkeleton } from "@/components/files/files-skeletons";
import { GalleryScreen } from "@/components/files/gallery-screen";
import type { GalleryScreenData } from "@/lib/models";
import { useGalleryScreen, useGalleryViewModel } from "./view-model";

export function GalleryView() {
  const data = useGalleryScreen();
  if (!data) return <GallerySkeleton />;
  return <Gallery data={data} />;
}

function Gallery({ data }: { data: GalleryScreenData }) {
  const vm = useGalleryViewModel(data.gallery, data.together);
  return <GalleryScreen {...vm} />;
}
