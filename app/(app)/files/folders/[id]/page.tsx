import type { Metadata } from "next";
import { FolderView } from "./view";

export const metadata: Metadata = { title: "Folder" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default async function FolderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <FolderView folderId={id} />;
}
