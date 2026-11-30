import type { Metadata } from "next";
import { ChallengeView } from "./view";

export const metadata: Metadata = { title: "Challenge" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default async function ChallengePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ChallengeView id={id} />;
}
