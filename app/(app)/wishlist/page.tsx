import type { Metadata } from "next";
import { WishlistView } from "./view";

export const metadata: Metadata = { title: "Wishlist" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function WishlistPage() {
  return <WishlistView />;
}
