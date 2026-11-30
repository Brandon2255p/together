"use client";

import { ScreenSkeleton } from "@/components/ui/skeleton";
import { WishlistScreen } from "@/components/wishlist/wishlist-screen";
import { useWishlistScreen, useWishlistViewModel, type WishlistViewData } from "./view-model";

export function WishlistView() {
  const data = useWishlistScreen();
  if (!data) return <ScreenSkeleton title="Wishlist" segmented rows={4} />;
  return <Wishlist data={data} />;
}

function Wishlist({ data }: { data: WishlistViewData }) {
  const vm = useWishlistViewModel(data);
  return <WishlistScreen {...vm} />;
}
