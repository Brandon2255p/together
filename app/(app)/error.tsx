"use client";

import { RefreshCwIcon } from "lucide-react";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/layout";

export default function AppError({ error, reset }: { error: Error; reset: () => void }) {
  // a screen's failed load is kept as an error; clear it so "Try again" loads it again
  const queries = useQueryErrorResetBoundary();
  return (
    <EmptyState
      className="mt-10"
      icon={<RefreshCwIcon aria-hidden />}
      title="That didn't load"
      body={error.message}
      action={
        <Button
          size="md"
          onClick={() => {
            queries.reset();
            reset();
          }}
        >
          Try again
        </Button>
      }
    />
  );
}
