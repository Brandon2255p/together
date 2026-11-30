import type { Metadata } from "next";
import { TogethersView } from "./view";

export const metadata: Metadata = { title: "Your Togethers" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function TogethersPage() {
  return <TogethersView />;
}
