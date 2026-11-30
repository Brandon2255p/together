import type { Metadata } from "next";
import { ProfileView } from "./view";

export const metadata: Metadata = { title: "You" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function ProfilePage() {
  return <ProfileView />;
}
