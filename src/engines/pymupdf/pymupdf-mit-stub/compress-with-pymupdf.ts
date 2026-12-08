import type { PyMuPdfCompressionInput } from "@/engines/pymupdf/pymupdf-types";

export async function compressWithPyMuPdf(
  input: PyMuPdfCompressionInput,
): Promise<Uint8Array> {
  void input;

  throw new Error("This compression level is only available in AGPL builds.");
}
