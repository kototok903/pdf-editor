import { useCallback, useEffect, useRef, useState } from "react";

import type { EditorOverlay, ImageAsset } from "@/features/editor/editor-types";
import {
  activeDraftKey,
  clearActiveDraft,
  type PersistedEditorDraftRecord,
  type PersistedEditorProjectRecord,
  putPersistedImageAssets,
  readActiveDraft,
  readPersistedImageAssets,
  writeActiveDraft,
} from "@/features/editor/lib/editor-draft-db";
import {
  areEditorHistoriesEqual,
  type EditorHistoryState,
  getHistoryImageAssetIds,
} from "@/features/editor/lib/editor-history";
import type { Project } from "@/features/editor/lib/editor-projects";
import {
  imageAssetFromPersistedRecord,
  toPersistedImageAssetRecord,
} from "@/features/editor/lib/persisted-image-assets";
import {
  getPersistedProjectRecordId,
  partitionPersistedProjectRecords,
} from "@/features/editor/lib/persisted-project-records";
import type { LoadedPdfDocument } from "@/features/pdf/pdf-types";

export type LocalDraftHydrationState =
  | "idle"
  | "hydrating"
  | "hydrated"
  | "error";

type LocalDraftHydrationResult = {
  didFailToReadDraft: boolean;
  didFailToReadImageAssets: boolean;
  /**
   * When `draft.projects` is present, it contains only the restorable projects.
   */
  draft: PersistedEditorDraftRecord | null;
  imageAssets: ImageAsset[];
  unrestorableProjectCount: number;
};

type ProjectModifiedAtCache = Map<
  string,
  { history: EditorHistoryState; lastModifiedAt: number }
>;

type UseLocalDraftPersistenceOptions = {
  activeProjectId: string | null;
  currentPage: number;
  document: LoadedPdfDocument | null;
  history: EditorHistoryState;
  imageAssets: ImageAsset[];
  isReadyToPersist: boolean;
  overlays: EditorOverlay[];
  projects: Project[];
};

export function useLocalDraftPersistence({
  activeProjectId,
  currentPage,
  document,
  history,
  imageAssets,
  isReadyToPersist,
  overlays,
  projects,
}: UseLocalDraftPersistenceOptions) {
  const [hydrationState, setHydrationState] =
    useState<LocalDraftHydrationState>("idle");
  const projectModifiedAtCacheRef = useRef<ProjectModifiedAtCache>(new Map());
  const unrestorableProjectRecordsRef = useRef<unknown[]>([]);
  // Stored data that failed to load must never be overwritten by the empty
  // in-memory state, so persistence stays off for the rest of the session.
  const isPersistenceDisabled = hydrationState === "error";
  const canPersist = isReadyToPersist && !isPersistenceDisabled;

  const hydrateLocalDraft =
    useCallback(async (): Promise<LocalDraftHydrationResult> => {
      setHydrationState("hydrating");

      const [imageAssetsResult, draftResult] = await Promise.allSettled([
        readPersistedImageAssets(),
        readActiveDraft(),
      ]);
      const restoredImageAssets =
        imageAssetsResult.status === "fulfilled"
          ? imageAssetsResult.value.flatMap((record) => {
              try {
                return [imageAssetFromPersistedRecord(record)];
              } catch {
                return [];
              }
            })
          : [];
      const restoredDraft = getRestorableDraft(
        draftResult.status === "fulfilled" ? draftResult.value : null,
      );
      const didFailToReadDraft =
        draftResult.status === "rejected" || restoredDraft.isUnreadable;

      unrestorableProjectRecordsRef.current = didFailToReadDraft
        ? []
        : restoredDraft.unrestorableProjectRecords;
      setHydrationState(didFailToReadDraft ? "error" : "hydrated");

      return {
        didFailToReadDraft,
        didFailToReadImageAssets: imageAssetsResult.status === "rejected",
        draft: didFailToReadDraft ? null : restoredDraft.draft,
        imageAssets: restoredImageAssets,
        unrestorableProjectCount: didFailToReadDraft
          ? 0
          : restoredDraft.unrestorableProjectRecords.length,
      };
    }, []);

  const disablePersistence = useCallback(() => {
    setHydrationState("error");
  }, []);

  const resetPersistenceAfterStorageCleared = useCallback(() => {
    unrestorableProjectRecordsRef.current = [];
    setHydrationState("hydrated");
  }, []);

  const clearStoredDraft = useCallback(async () => {
    if (isPersistenceDisabled) {
      return;
    }

    if (unrestorableProjectRecordsRef.current.length > 0) {
      await writeUnrestorableProjectRecords(
        unrestorableProjectRecordsRef.current,
      );
      return;
    }

    await clearActiveDraft();
  }, [isPersistenceDisabled]);

  const persistLocalDraftNow = useCallback(
    async (options: { projects?: Project[] } = {}) => {
      if (!isReadyToPersist) {
        return;
      }

      if (isPersistenceDisabled) {
        throw new Error("Local saving is disabled for this session.");
      }

      await persistRecentImages(imageAssets);
      await persistActiveDraft({
        currentPage,
        document,
        history,
        activeProjectId,
        imageAssets,
        modifiedAtCache: projectModifiedAtCacheRef.current,
        projects: options.projects ?? projects,
        unrestorableProjectRecords: unrestorableProjectRecordsRef.current,
      });
    },
    [
      activeProjectId,
      currentPage,
      document,
      history,
      imageAssets,
      isPersistenceDisabled,
      isReadyToPersist,
      projects,
    ],
  );

  useEffect(() => {
    if (!canPersist) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void persistRecentImages(imageAssets).catch(() => {
        // Persistence is best-effort; editing should continue.
      });
    }, 500);

    return () => window.clearTimeout(timeoutId);
  }, [canPersist, imageAssets]);

  useEffect(() => {
    if (!canPersist) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      void persistActiveDraft({
        currentPage,
        document,
        history,
        activeProjectId,
        imageAssets,
        modifiedAtCache: projectModifiedAtCacheRef.current,
        projects,
        unrestorableProjectRecords: unrestorableProjectRecordsRef.current,
      }).catch(() => {
        // Persistence is best-effort; editing should continue.
      });
    }, 500);

    return () => window.clearTimeout(timeoutId);
  }, [
    activeProjectId,
    canPersist,
    currentPage,
    document,
    history,
    imageAssets,
    overlays,
    projects,
  ]);

  return {
    clearStoredDraft,
    disablePersistence,
    hydrateLocalDraft,
    hydrationState,
    persistLocalDraftNow,
    resetPersistenceAfterStorageCleared,
  };
}

function getRestorableDraft(draft: PersistedEditorDraftRecord | null): {
  draft: PersistedEditorDraftRecord | null;
  isUnreadable: boolean;
  unrestorableProjectRecords: unknown[];
} {
  if (draft === null || draft === undefined) {
    return { draft: null, isUnreadable: false, unrestorableProjectRecords: [] };
  }

  if (typeof draft !== "object") {
    return { draft: null, isUnreadable: true, unrestorableProjectRecords: [] };
  }

  if (draft.projects === undefined) {
    return { draft, isUnreadable: false, unrestorableProjectRecords: [] };
  }

  if (!Array.isArray(draft.projects)) {
    return { draft: null, isUnreadable: true, unrestorableProjectRecords: [] };
  }

  const { restorable, unrestorable } = partitionPersistedProjectRecords(
    draft.projects,
  );

  return {
    draft: { ...draft, projects: restorable },
    isUnreadable: false,
    unrestorableProjectRecords: unrestorable,
  };
}

async function writeUnrestorableProjectRecords(
  unrestorableProjectRecords: unknown[],
) {
  await writeActiveDraft({
    currentPage: 1,
    documentSources: [],
    fileName: "",
    id: activeDraftKey,
    imageAssetIds: [],
    overlays: [],
    pdfBytes: new ArrayBuffer(0),
    projects: unrestorableProjectRecords as PersistedEditorProjectRecord[],
    updatedAt: Date.now(),
  });
}

async function persistRecentImages(imageAssets: ImageAsset[]) {
  await putPersistedImageAssets(
    imageAssets.map((asset) => toPersistedImageAssetRecord(asset)),
  );
}

async function persistActiveDraft({
  currentPage,
  document,
  history,
  activeProjectId,
  imageAssets,
  modifiedAtCache,
  projects,
  unrestorableProjectRecords,
}: {
  activeProjectId: string | null;
  currentPage: number;
  document: LoadedPdfDocument | null;
  history: EditorHistoryState;
  imageAssets: ImageAsset[];
  modifiedAtCache: ProjectModifiedAtCache;
  projects: Project[];
  unrestorableProjectRecords: unknown[];
}) {
  const projectsToPersist = getProjectsToPersist({
    activeProjectId,
    currentPage,
    document,
    history,
    modifiedAtCache,
    projects,
  });
  const projectIdsToPersist = new Set(
    projectsToPersist.map((project) => project.id),
  );
  const preservedProjectRecords = unrestorableProjectRecords.filter(
    (record) => {
      const recordId = getPersistedProjectRecordId(record);

      return recordId === null || !projectIdsToPersist.has(recordId);
    },
  ) as PersistedEditorProjectRecord[];

  if (projectsToPersist.length === 0) {
    if (preservedProjectRecords.length > 0) {
      await writeUnrestorableProjectRecords(preservedProjectRecords);
    } else {
      await clearActiveDraft();
    }

    return;
  }

  const imageAssetIds = getPersistedProjectImageAssetIds(
    imageAssets,
    projectsToPersist.map((project) => project.history),
  );
  const activeProject =
    projectsToPersist.find((project) => project.id === activeProjectId) ??
    projectsToPersist[0];

  await writeActiveDraft({
    activeProjectId: activeProject.id,
    currentPage: activeProject.currentPage,
    documentSources: activeProject.documentSources,
    fileName: activeProject.fileName,
    history: activeProject.history,
    id: activeDraftKey,
    imageAssetIds,
    metadata: activeProject.metadata,
    overlays: activeProject.history.present.overlays,
    originalMetadata: activeProject.originalMetadata,
    pdfBytes: activeProject.pdfBytes,
    projectId: activeProject.id,
    projects: [
      ...projectsToPersist.map((project) => ({
        createdAt: project.createdAt,
        currentPage: project.currentPage,
        documentSources: project.documentSources,
        fileName: project.fileName,
        history: project.history,
        id: project.id,
        metadata: project.metadata,
        originalMetadata: project.originalMetadata,
        pageCount: project.pageCount,
        pdfBytes: project.pdfBytes,
        updatedAt: project.lastModifiedAt,
      })),
      ...preservedProjectRecords,
    ],
    updatedAt: activeProject.lastModifiedAt,
  });
}

function getProjectsToPersist({
  activeProjectId,
  currentPage,
  document,
  history,
  modifiedAtCache,
  projects,
}: {
  activeProjectId: string | null;
  currentPage: number;
  document: LoadedPdfDocument | null;
  history: EditorHistoryState;
  modifiedAtCache: ProjectModifiedAtCache;
  projects: Project[];
}) {
  if (!activeProjectId || !document) {
    return projects;
  }

  const activeProject =
    projects.find((project) => project.id === activeProjectId) ?? null;
  const nextDocumentSources = activeProject?.documentSources ?? [
    {
      bytes: document.bytes,
      fileName: document.fileName,
      id: history.present.documentPages[0]?.sourceId ?? crypto.randomUUID(),
      pageCount: document.pageCount,
    },
  ];
  const nextActiveProject: Project = {
    createdAt: activeProject?.createdAt ?? Date.now(),
    currentPage: Math.min(document.pageCount, Math.max(1, currentPage)),
    documentSources: nextDocumentSources,
    fileName: document.fileName,
    history,
    id: activeProjectId,
    lastModifiedAt: activeProject
      ? getProjectLastModifiedAt(activeProject, history, modifiedAtCache)
      : Date.now(),
    metadata: activeProject?.metadata,
    originalMetadata:
      activeProject?.originalMetadata ?? activeProject?.metadata,
    pageCount: document.pageCount,
    pdfBytes: document.bytes,
  };

  if (!activeProject) {
    return [...projects, nextActiveProject];
  }

  return projects.map((project) =>
    project.id === activeProjectId ? nextActiveProject : project,
  );
}

function getProjectLastModifiedAt(
  project: Project,
  nextHistory: EditorHistoryState,
  modifiedAtCache: ProjectModifiedAtCache,
) {
  if (areEditorHistoriesEqual(project.history, nextHistory)) {
    return project.lastModifiedAt;
  }

  const cachedModifiedAt = modifiedAtCache.get(project.id);

  if (cachedModifiedAt?.history === nextHistory) {
    return cachedModifiedAt.lastModifiedAt;
  }

  const lastModifiedAt = Date.now();

  modifiedAtCache.set(project.id, {
    history: nextHistory,
    lastModifiedAt,
  });

  return lastModifiedAt;
}

export function getPersistedDraftImageAssetIds(
  imageAssets: ImageAsset[],
  overlays: EditorOverlay[],
  history?: EditorHistoryState,
) {
  const referencedImageAssetIds = new Set(
    overlays
      .filter(
        (overlay) => overlay.type === "image" || overlay.type === "signature",
      )
      .map((overlay) => overlay.assetId),
  );

  if (history) {
    for (const assetId of getHistoryImageAssetIds(history)) {
      referencedImageAssetIds.add(assetId);
    }
  }

  return imageAssets
    .filter(
      (asset) =>
        !asset.isHiddenFromRecents || referencedImageAssetIds.has(asset.id),
    )
    .map((asset) => asset.id);
}

export function getPersistedProjectImageAssetIds(
  imageAssets: ImageAsset[],
  histories: EditorHistoryState[],
) {
  const referencedImageAssetIds = new Set<string>();

  for (const history of histories) {
    for (const assetId of getHistoryImageAssetIds(history)) {
      referencedImageAssetIds.add(assetId);
    }
  }

  return imageAssets
    .filter(
      (asset) =>
        !asset.isHiddenFromRecents || referencedImageAssetIds.has(asset.id),
    )
    .map((asset) => asset.id);
}
