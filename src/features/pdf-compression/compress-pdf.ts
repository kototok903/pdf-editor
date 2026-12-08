import { PDFDocument } from "pdf-lib";

import { compressWithPyMuPdf } from "@/engines/pymupdf/pymupdf";
import { compressWithQpdf } from "@/engines/qpdf/qpdf";
import {
  getPdfCompressionPreset,
  pdfCompressionPresets,
  pdfLossyCompressionImageOptions,
} from "@/features/pdf-compression/compression-presets";
import type {
  PdfCompressionEngine,
  PdfCompressionPresetId,
  PdfCompressionProgress,
  PdfCompressionResult,
  PdfLossyCompressionPresetId,
} from "@/features/pdf-compression/compression-types";
import { isAgplCompressionEnabled } from "@/lib/feature-flags";

type CompressExportedPdfOptions = {
  bytes: Uint8Array;
  onProgress?: (progress: PdfCompressionProgress) => void;
  presetId: PdfCompressionPresetId;
};

export async function compressExportedPdf({
  bytes,
  onProgress,
  presetId,
}: CompressExportedPdfOptions): Promise<PdfCompressionResult> {
  const preset = getPdfCompressionPreset(presetId);

  if (preset.id === "original" || preset.engine === "none") {
    return createResult({
      bytes,
      engine: "none",
      originalByteLength: bytes.byteLength,
      presetId,
      usedFallback: false,
    });
  }

  if (preset.engine === "qpdf") {
    onProgress?.({
      stage: "optimizing",
      text: "Optimizing PDF structure...",
    });

    const qpdfOutput = await compressWithQpdf(bytes);
    const qpdfBytes = await getValidPdfBytes(qpdfOutput);

    return createSmallestResult({
      candidates: [{ bytes: qpdfBytes, engine: "qpdf" }],
      originalBytes: bytes,
      presetId,
    });
  }

  if (!isAgplCompressionEnabled()) {
    throw new Error("This compression level is only available in AGPL builds.");
  }

  if (!isLossyPreset(preset.id)) {
    throw new Error("Unsupported compression preset.");
  }

  onProgress?.({
    stage: "loading-engine",
    text: "Loading strong compression engine...",
  });

  onProgress?.({
    stage: "compressing",
    text: `Compressing with ${preset.label} preset...`,
  });

  const pymupdfOutput = await compressWithPyMuPdf({
    bytes,
    images: pdfLossyCompressionImageOptions[preset.id],
  });
  const pymupdfBytes = await getValidPdfBytes(pymupdfOutput);

  let qpdfPostPassBytes: Uint8Array | null = null;

  try {
    onProgress?.({
      stage: "optimizing",
      text: "Optimizing compressed PDF structure...",
    });
    const qpdfPostPassOutput = await compressWithQpdf(pymupdfBytes);
    qpdfPostPassBytes = await getValidPdfBytes(qpdfPostPassOutput);
  } catch (error) {
    console.warn("QPDF post-pass failed.", error);
  }

  return createSmallestResult({
    candidates: qpdfPostPassBytes
      ? [
          { bytes: pymupdfBytes, engine: "pymupdf" },
          { bytes: qpdfPostPassBytes, engine: "qpdf" },
        ]
      : [{ bytes: pymupdfBytes, engine: "pymupdf" }],
    originalBytes: bytes,
    presetId,
  });
}

export function isPdfCompressionPresetAvailable(
  presetId: PdfCompressionPresetId,
) {
  const preset = getPdfCompressionPreset(presetId);

  return preset.license !== "agpl" || isAgplCompressionEnabled();
}

export function getAvailablePdfCompressionPresets() {
  return pdfCompressionPresets.map((preset) => ({
    ...preset,
    isAvailable: isPdfCompressionPresetAvailable(preset.id),
  }));
}

async function getValidPdfBytes(bytes: Uint8Array) {
  if (bytes.byteLength === 0) {
    throw new Error("Compression returned an empty PDF.");
  }

  await PDFDocument.load(bytes, {
    updateMetadata: false,
  });

  return bytes;
}

function createSmallestResult({
  candidates,
  originalBytes,
  presetId,
}: {
  candidates: { bytes: Uint8Array; engine: PdfCompressionEngine }[];
  originalBytes: Uint8Array;
  presetId: PdfCompressionPresetId;
}) {
  const smallestCandidate = candidates.reduce<{
    bytes: Uint8Array;
    engine: PdfCompressionEngine;
  } | null>(
    (smallest, candidate) =>
      !smallest || candidate.bytes.byteLength < smallest.bytes.byteLength
        ? candidate
        : smallest,
    null,
  );

  if (
    !smallestCandidate ||
    smallestCandidate.bytes.byteLength >= originalBytes.byteLength
  ) {
    return createResult({
      bytes: originalBytes,
      engine: "none",
      originalByteLength: originalBytes.byteLength,
      presetId,
      usedFallback: true,
    });
  }

  return createResult({
    bytes: smallestCandidate.bytes,
    engine: smallestCandidate.engine,
    originalByteLength: originalBytes.byteLength,
    presetId,
    usedFallback: false,
  });
}

function createResult({
  bytes,
  engine,
  originalByteLength,
  presetId,
  usedFallback,
}: Omit<PdfCompressionResult, "compressedByteLength">) {
  return {
    bytes,
    compressedByteLength: bytes.byteLength,
    engine,
    originalByteLength,
    presetId,
    usedFallback,
  };
}

function isLossyPreset(
  presetId: PdfCompressionPresetId,
): presetId is PdfLossyCompressionPresetId {
  return (
    presetId === "lossy-1" ||
    presetId === "lossy-2" ||
    presetId === "lossy-3" ||
    presetId === "lossy-4"
  );
}
