import type { Metadata } from "next";
import { HomeView } from "./view";

export const metadata: Metadata = { title: "Home" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function HomePage() {
  return <HomeView />;
}
