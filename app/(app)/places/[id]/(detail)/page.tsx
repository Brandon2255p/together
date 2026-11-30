import type { Metadata } from "next";
import { PlaceDetailView } from "./view";

export const metadata: Metadata = { title: "Place" };

/** no data here: the view shows what this device kept, then what the server says (see _lib/use-screen.ts) */
export default async function PlaceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlaceDetailView id={id} />;
}
