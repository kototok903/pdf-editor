import type { DocumentSource } from "@/features/editor/editor-types";
import type { PersistedEditorProjectRecord } from "@/features/editor/lib/editor-draft-db";
import { restoreEditorHistory } from "@/features/editor/lib/editor-history";
import { getFiniteNumber, isRecord } from "@/lib/utils";

export type PartitionedPersistedProjectRecords = {
  restorable: PersistedEditorProjectRecord[];
  /**
   * Raw records that can't be opened in this version of the app.
   * They are written back unchanged so that loading them never loses data.
   */
  unrestorable: unknown[];
};

export function partitionPersistedProjectRecords(
  records: readonly unknown[],
): PartitionedPersistedProjectRecords {
  const restorable: PersistedEditorProjectRecord[] = [];
  const unrestorable: unknown[] = [];

  for (const record of records) {
    const restorableRecord = toRestorablePersistedProjectRecord(record);

    if (restorableRecord) {
      restorable.push(restorableRecord);
    } else {
      unrestorable.push(record);
    }
  }

  return { restorable, unrestorable };
}

export function getPersistedProjectRecordId(record: unknown) {
  return isRecord(record) && typeof record.id === "string" ? record.id : null;
}

function toRestorablePersistedProjectRecord(
  record: unknown,
): PersistedEditorProjectRecord | null {
  if (
    !isRecord(record) ||
    typeof record.id !== "string" ||
    record.id === "" ||
    typeof record.fileName !== "string" ||
    !(record.pdfBytes instanceof ArrayBuffer)
  ) {
    return null;
  }

  if (
    record.documentSources !== undefined &&
    (!Array.isArray(record.documentSources) ||
      !record.documentSources.every(isDocumentSource))
  ) {
    return null;
  }

  if (record.history !== undefined && !canRestoreHistory(record.history)) {
    return null;
  }

  return {
    ...(record as PersistedEditorProjectRecord),
    createdAt: getFiniteNumber(record.createdAt, 0),
    currentPage: getFiniteNumber(record.currentPage, 1),
    documentSources: (record.documentSources as DocumentSource[]) ?? [],
    pageCount: getFiniteNumber(record.pageCount, 0),
    updatedAt: getFiniteNumber(record.updatedAt, 0),
  };
}

function isDocumentSource(value: unknown): value is DocumentSource {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.fileName === "string" &&
    value.bytes instanceof ArrayBuffer &&
    typeof value.pageCount === "number"
  );
}

function canRestoreHistory(history: unknown) {
  try {
    restoreEditorHistory(history as Parameters<typeof restoreEditorHistory>[0]);
    return true;
  } catch {
    return false;
  }
}
