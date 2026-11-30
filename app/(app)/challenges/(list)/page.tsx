import type { Metadata } from "next";
import { ChallengesView } from "./view";

export const metadata: Metadata = { title: "Challenges" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function ChallengesPage() {
  return <ChallengesView />;
}
