"use client";

import { ProfileScreen } from "@/components/profile/profile-screen";
import { ScreenSkeleton } from "@/components/ui/skeleton";
import type { ProfileScreenData } from "@/lib/models";
import { useProfileScreen, useProfileViewModel } from "./view-model";

export function ProfileView() {
  const data = useProfileScreen();
  if (!data) return <ScreenSkeleton title="You" back="button" card rows={2} />;
  return <Profile data={data} />;
}

function Profile({ data }: { data: ProfileScreenData }) {
  const vm = useProfileViewModel(data.together, data.vapidPublicKey);
  return <ProfileScreen {...vm} />;
}
