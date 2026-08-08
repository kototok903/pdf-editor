import { useEffect } from "react";

export const defaultEditorDocumentTitle = "PDF Editor — Free Online & Private";

export function getEditorDocumentTitle(
  projectDisplayName: string | null | undefined,
) {
  const normalizedProjectDisplayName = projectDisplayName?.trim();

  return normalizedProjectDisplayName
    ? `${normalizedProjectDisplayName} — PDF Editor`
    : defaultEditorDocumentTitle;
}

export function useEditorDocumentTitle(
  projectDisplayName: string | null | undefined,
) {
  useEffect(() => {
    document.title = getEditorDocumentTitle(projectDisplayName);
  }, [projectDisplayName]);
}
