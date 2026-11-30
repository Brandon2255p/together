import type { Metadata } from "next";
import { TogetherView } from "./view";

export const metadata: Metadata = { title: "Your Together" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function TogetherPage() {
  return <TogetherView />;
}
