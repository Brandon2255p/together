"use client";

import { notFound } from "next/navigation";
import type { Documents, Together } from "@/lib/models";
import type { DocumentsScreenProps } from "@/components/files/documents-screen";
import { useDocumentsScreen, useDocumentsViewModel } from "../../(drive)/view-model";

/** a folder (screen 40) is the drive narrowed to one folder: uploads go into it, and its ••• renames or deletes it */
export function useFolderViewModel(documents: Documents, together: Together, folderId: string): DocumentsScreenProps {
  return useDocumentsViewModel(documents, together, folderId);
}

/** the drive's data (shared with Files), or not found when the folder isn't in it */
export function useFolderScreen(folderId: string) {
  const data = useDocumentsScreen();
  if (data && !data.documents.folders.some((f) => f.id === folderId)) notFound();
  return data;
}
