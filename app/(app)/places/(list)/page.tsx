import type { Metadata } from "next";
import { Suspense } from "react";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { PlacesView } from "./view";

export const metadata: Metadata = { title: "Places" };

/**
 * No data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts). It reads
 * the query string in the browser, so the page itself is static.
 */
export default function PlacesPage() {
  return (
    <Suspense fallback={<ScreenSkeleton title="Places" segmented rows={4} />}>
      <PlacesView />
    </Suspense>
  );
}
