import { describe, expect, it } from "vitest";

import type { PersistedEditorProjectRecord } from "@/features/editor/lib/editor-draft-db";
import { createEditorHistory } from "@/features/editor/lib/editor-history";
import {
  getPersistedProjectRecordId,
  partitionPersistedProjectRecords,
} from "@/features/editor/lib/persisted-project-records";

function createProjectRecord(
  patch: Partial<Record<keyof PersistedEditorProjectRecord, unknown>> = {},
) {
  return {
    createdAt: 100,
    currentPage: 2,
    documentSources: [
      {
        bytes: new Uint8Array([1, 2, 3]).buffer,
        fileName: "source.pdf",
        id: "source-1",
        pageCount: 3,
      },
    ],
    fileName: "project.pdf",
    history: createEditorHistory(),
    id: "project-1",
    pageCount: 3,
    pdfBytes: new Uint8Array([1, 2, 3]).buffer,
    updatedAt: 200,
    ...patch,
  };
}

describe("persisted project records", () => {
  it("keeps valid records restorable", () => {
    const record = createProjectRecord();

    expect(partitionPersistedProjectRecords([record])).toEqual({
      restorable: [record],
      unrestorable: [],
    });
  });

  it("separates broken records without dropping them", () => {
    const validRecord = createProjectRecord();
    const missingBytesRecord = createProjectRecord({
      id: "missing-bytes",
      pdfBytes: undefined,
    });
    const brokenHistoryRecord = createProjectRecord({
      history: { present: { overlays: { not: "an array" } } },
      id: "broken-history",
    });
    const brokenSourceRecord = createProjectRecord({
      documentSources: [{ id: "source-without-bytes" }],
      id: "broken-source",
    });
    const result = partitionPersistedProjectRecords([
      missingBytesRecord,
      validRecord,
      "not a record",
      brokenHistoryRecord,
      brokenSourceRecord,
    ]);

    expect(result.restorable).toEqual([validRecord]);
    expect(result.unrestorable).toEqual([
      missingBytesRecord,
      "not a record",
      brokenHistoryRecord,
      brokenSourceRecord,
    ]);
  });

  it("fills missing optional fields of restorable records", () => {
    const result = partitionPersistedProjectRecords([
      createProjectRecord({
        createdAt: undefined,
        currentPage: Number.NaN,
        documentSources: undefined,
        pageCount: undefined,
        updatedAt: undefined,
      }),
    ]);

    expect(result.restorable[0]).toMatchObject({
      createdAt: 0,
      currentPage: 1,
      documentSources: [],
      pageCount: 0,
      updatedAt: 0,
    });
  });

  it("reads ids only from object records", () => {
    expect(getPersistedProjectRecordId({ id: "project-1" })).toBe("project-1");
    expect(getPersistedProjectRecordId({ id: 1 })).toBeNull();
    expect(getPersistedProjectRecordId("project-1")).toBeNull();
  });
});
