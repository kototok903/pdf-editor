import { PDFDocument } from "pdf-lib";

export type DecryptPdf = (bytes: Uint8Array) => Promise<Uint8Array>;

// Decrypting loads the qpdf engine, so each source is decrypted once.
const decryptedBytesBySource = new WeakMap<ArrayBuffer, Promise<Uint8Array>>();

/**
 * Loads a PDF for export. pdf-lib can't modify encrypted PDFs, so an encrypted
 * source is decrypted first. The source bytes themselves are left untouched.
 */
export async function loadPdfLibDocument(
  bytes: ArrayBuffer,
  decryptPdf: DecryptPdf = decryptPdfWithQpdf,
): Promise<{ pdfDocument: PDFDocument; wasEncrypted: boolean }> {
  if (!decryptedBytesBySource.has(bytes)) {
    // pdf-lib's `EncryptedPDFError` can't be matched with `instanceof`, so
    // encryption is detected on a document loaded with it ignored.
    const pdfDocument = await PDFDocument.load(bytes, {
      ignoreEncryption: true,
      updateMetadata: false,
    });

    if (!pdfDocument.isEncrypted) {
      return { pdfDocument, wasEncrypted: false };
    }
  }

  return {
    pdfDocument: await PDFDocument.load(
      await getDecryptedBytes(bytes, decryptPdf),
      { updateMetadata: false },
    ),
    wasEncrypted: true,
  };
}

function getDecryptedBytes(bytes: ArrayBuffer, decryptPdf: DecryptPdf) {
  const cachedDecryptedBytes = decryptedBytesBySource.get(bytes);

  if (cachedDecryptedBytes) {
    return cachedDecryptedBytes;
  }

  const decryptedBytes = decryptPdf(new Uint8Array(bytes)).catch(() => {
    decryptedBytesBySource.delete(bytes);

    throw new Error("This PDF is encrypted and could not be unlocked.");
  });

  decryptedBytesBySource.set(bytes, decryptedBytes);

  return decryptedBytes;
}

async function decryptPdfWithQpdf(bytes: Uint8Array) {
  const { decryptWithQpdf } = await import("@/engines/qpdf/qpdf");

  return decryptWithQpdf(bytes);
}
