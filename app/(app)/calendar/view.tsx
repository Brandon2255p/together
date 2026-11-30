"use client";

import { CalendarScreen } from "@/components/calendar/calendar-screen";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import { useCalendarScreen, useCalendarViewModel, type CalendarViewData } from "./view-model";

export function CalendarView() {
  const data = useCalendarScreen();
  if (!data) return <ScreenSkeleton title="Calendar" card rows={2} />;
  return <Calendar data={data} />;
}

function Calendar({ data }: { data: CalendarViewData }) {
  const vm = useCalendarViewModel(data);
  return <CalendarScreen {...vm} />;
}
