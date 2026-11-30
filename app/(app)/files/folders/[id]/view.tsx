"use client";

import { DocumentsScreen } from "@/components/files/documents-screen";
import { DocumentsSkeleton } from "@/components/files/files-skeletons";
import type { DocumentsScreenData } from "@/lib/models";
import { useFolderScreen, useFolderViewModel } from "./view-model";

export function FolderView({ folderId }: { folderId: string }) {
  const data = useFolderScreen(folderId);
  if (!data) return <DocumentsSkeleton />;
  return <Folder data={data} folderId={folderId} />;
}

function Folder({ data, folderId }: { data: DocumentsScreenData; folderId: string }) {
  const vm = useFolderViewModel(data.documents, data.together, folderId);
  return <DocumentsScreen {...vm} />;
}
