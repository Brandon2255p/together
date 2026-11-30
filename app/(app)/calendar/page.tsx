import type { Metadata } from "next";
import { Suspense } from "react";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { CalendarView } from "./view";

export const metadata: Metadata = { title: "Calendar" };

/**
 * No data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts). It reads
 * the query string in the browser, so the page itself is static.
 */
export default function CalendarPage() {
  return (
    <Suspense fallback={<ScreenSkeleton title="Calendar" card rows={2} />}>
      <CalendarView />
    </Suspense>
  );
}
