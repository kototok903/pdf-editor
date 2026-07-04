export type PdfLossyCompressionPresetId =
  | "lossy-1"
  | "lossy-2"
  | "lossy-3"
  | "lossy-4";

export type PdfCompressionPresetId =
  | "original"
  | "lossless"
  | "lossy-1"
  | "lossy-2"
  | "lossy-3"
  | "lossy-4";

export type PdfCompressionEngine = "none" | "qpdf" | "pymupdf";

export type PdfCompressionPreset = {
  description: React.ReactNode;
  engine: PdfCompressionEngine;
  id: PdfCompressionPresetId;
  label: string;
  license: "mit" | "agpl";
};

export type PdfCompressionResult = {
  bytes: Uint8Array;
  compressedByteLength: number;
  engine: PdfCompressionEngine;
  originalByteLength: number;
  presetId: PdfCompressionPresetId;
  usedFallback: boolean;
};

export type PdfCompressionProgress = {
  stage: "exporting" | "loading-engine" | "compressing" | "optimizing";
  text: string;
};
