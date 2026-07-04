import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";

import { compressExportedPdf } from "@/features/pdf-compression/compress-pdf";

describe("compressExportedPdf", () => {
  it("returns original bytes for the original preset", async () => {
    const bytes = await createSimplePdfBytes();
    const result = await compressExportedPdf({
      bytes,
      presetId: "original",
    });

    expect(result.bytes).toEqual(bytes);
    expect(result.engine).toBe("none");
    expect(result.usedFallback).toBe(false);
  });

  it("rejects AGPL presets in the default MIT build", async () => {
    const bytes = await createSimplePdfBytes();

    await expect(
      compressExportedPdf({
        bytes,
        presetId: "lossy-1",
      }),
    ).rejects.toThrow("only available in AGPL builds");
  });
});

async function createSimplePdfBytes() {
  const pdfDocument = await PDFDocument.create();
  pdfDocument.addPage([200, 200]);

  return pdfDocument.save();
}
