import type { Metadata } from "next";
import { Suspense } from "react";
import { GallerySkeleton } from "@/components/files/files-skeletons";
import { GalleryView } from "./view";

export const metadata: Metadata = { title: "Gallery" };

/**
 * No data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts). It reads
 * the query string in the browser, so the page itself is static.
 */
export default function GalleryPage() {
  return (
    <Suspense fallback={<GallerySkeleton />}>
      <GalleryView />
    </Suspense>
  );
}
