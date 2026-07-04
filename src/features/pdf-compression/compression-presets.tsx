import { FlameKindlingIcon } from "lucide-react";

import type {
  PdfCompressionPreset,
  PdfCompressionPresetId,
} from "@/features/pdf-compression/compression-types";

export const pdfCompressionPresets: PdfCompressionPreset[] = [
  {
    description: "Export without compression.",
    engine: "none",
    id: "original",
    label: "Original PDF",
    license: "mit",
  },
  {
    description: "Optimize structure. Preserve image quality.",
    engine: "qpdf",
    id: "lossless",
    label: "Lossless",
    license: "mit",
  },
  {
    description: "Moderate compression. Slight quality losses.",
    engine: "pymupdf",
    id: "lossy-1",
    label: "Milli",
    license: "agpl",
  },
  {
    description: "Stronger compression.",
    engine: "pymupdf",
    id: "lossy-2",
    label: "Micro",
    license: "agpl",
  },
  {
    description: "Even stronger compression. Noticable quality losses.",
    engine: "pymupdf",
    id: "lossy-3",
    label: "Nano",
    license: "agpl",
  },
  {
    description: (
      <span className="flex items-center gap-1">
        ... quality..? <FlameKindlingIcon aria-hidden className="size-4" />
      </span>
    ),
    engine: "pymupdf",
    id: "lossy-4",
    label: "Pico",
    license: "agpl",
  },
];

export function getPdfCompressionPreset(presetId: PdfCompressionPresetId) {
  return (
    pdfCompressionPresets.find((preset) => preset.id === presetId) ??
    pdfCompressionPresets[0]
  );
}

export function formatCompressionSavings({
  compressedByteLength,
  originalByteLength,
}: {
  compressedByteLength: number;
  originalByteLength: number;
}) {
  if (originalByteLength <= 0 || compressedByteLength >= originalByteLength) {
    return "No size reduction";
  }

  const savedPercent = Math.round(
    (1 - compressedByteLength / originalByteLength) * 100,
  );

  return `${formatByteSize(originalByteLength)} to ${formatByteSize(
    compressedByteLength,
  )} (-${savedPercent}%)`;
}

export function formatByteSize(byteLength: number) {
  if (byteLength < 1024) {
    return `${byteLength} B`;
  }

  const kib = byteLength / 1024;

  if (kib < 1024) {
    return `${formatSizeNumber(kib)} KB`;
  }

  return `${formatSizeNumber(kib / 1024)} MB`;
}

function formatSizeNumber(value: number) {
  return value >= 10 ? value.toFixed(0) : value.toFixed(1);
}
