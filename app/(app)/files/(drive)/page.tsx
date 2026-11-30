import type { Metadata } from "next";
import { FilesView } from "./view";

export const metadata: Metadata = { title: "Files" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default function FilesPage() {
  return <FilesView />;
}
