import type { Metadata } from "next";
import { Suspense } from "react";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { ListsView } from "./view";

export const metadata: Metadata = { title: "Lists" };

/**
 * No data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts). It reads
 * the query string in the browser, so the page itself is static.
 */
export default function ListsPage() {
  return (
    <Suspense fallback={<ScreenSkeleton title="Lists" segmented rows={5} />}>
      <ListsView />
    </Suspense>
  );
}
