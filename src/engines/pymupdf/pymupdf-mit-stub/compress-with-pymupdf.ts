import type { PdfLossyCompressionPresetId } from "@/features/pdf-compression/compression-types";

export async function compressWithPyMuPdf(input: {
  bytes: Uint8Array;
  presetId: PdfLossyCompressionPresetId;
}): Promise<Uint8Array> {
  void input;

  throw new Error("This compression level is only available in AGPL builds.");
}
