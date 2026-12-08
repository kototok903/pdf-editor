import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";

import { loadPdfLibDocument } from "@/features/pdf-export/lib/load-pdf-lib-document";
import { copyToArrayBuffer } from "@/lib/binary-utils";

describe("loadPdfLibDocument", () => {
  it("loads an unencrypted PDF without decrypting it", async () => {
    const decryptPdf = vi.fn();
    const result = await loadPdfLibDocument(await createPdf(), decryptPdf);

    expect(decryptPdf).not.toHaveBeenCalled();
    expect(result.wasEncrypted).toBe(false);
    expect(result.pdfDocument.getPageCount()).toBe(1);
  });

  it("decrypts an encrypted PDF once per source", async () => {
    const plainBytes = new Uint8Array(await createPdf());
    const encryptedBytes = await createPdf({ isEncrypted: true });
    const decryptPdf = vi.fn(async () => plainBytes);

    const firstResult = await loadPdfLibDocument(encryptedBytes, decryptPdf);
    const secondResult = await loadPdfLibDocument(encryptedBytes, decryptPdf);

    expect(decryptPdf).toHaveBeenCalledOnce();
    expect(firstResult.wasEncrypted).toBe(true);
    expect(firstResult.pdfDocument.isEncrypted).toBe(false);
    expect(secondResult.wasEncrypted).toBe(true);
    expect(secondResult.pdfDocument).not.toBe(firstResult.pdfDocument);
  });

  it("retries decryption after a failure", async () => {
    const plainBytes = new Uint8Array(await createPdf());
    const encryptedBytes = await createPdf({ isEncrypted: true });
    const decryptPdf = vi
      .fn<(bytes: Uint8Array) => Promise<Uint8Array>>()
      .mockRejectedValueOnce(new Error("qpdf failed"))
      .mockResolvedValueOnce(plainBytes);

    await expect(
      loadPdfLibDocument(encryptedBytes, decryptPdf),
    ).rejects.toThrow("This PDF is encrypted and could not be unlocked.");

    const result = await loadPdfLibDocument(encryptedBytes, decryptPdf);

    expect(result.wasEncrypted).toBe(true);
    expect(decryptPdf).toHaveBeenCalledTimes(2);
  });
});

/**
 * `isEncrypted` marks the PDF as encrypted without encrypting its content,
 * which is enough for pdf-lib to treat it as encrypted.
 */
async function createPdf({ isEncrypted = false } = {}) {
  const pdfDocument = await PDFDocument.create();

  pdfDocument.addPage([200, 300]);

  if (isEncrypted) {
    pdfDocument.context.trailerInfo.Encrypt = pdfDocument.context.register(
      pdfDocument.context.obj({ Filter: "Standard" }),
    );
  }

  return copyToArrayBuffer(await pdfDocument.save());
}
