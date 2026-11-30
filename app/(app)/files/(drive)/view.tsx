"use client";

import { DocumentsScreen } from "@/components/files/documents-screen";
import { DocumentsSkeleton } from "@/components/files/files-skeletons";
import type { DocumentsScreenData } from "@/lib/models";
import { useDocumentsScreen, useDocumentsViewModel } from "./view-model";

export function FilesView() {
  const data = useDocumentsScreen();
  if (!data) return <DocumentsSkeleton title="Files" />;
  return <Files data={data} />;
}

function Files({ data }: { data: DocumentsScreenData }) {
  const vm = useDocumentsViewModel(data.documents, data.together, null);
  return <DocumentsScreen {...vm} />;
}
