// SPDX-License-Identifier: AGPL-3.0-only

import type { PdfLossyCompressionPresetId } from "@/features/pdf-compression/compression-types";

type PyMuPdfConstructor = new (options: { assetPath: string }) => {
  compressPdf: (
    file: Blob,
    options: PyMuPdfCompressionOptions,
  ) => Promise<{ blob: Blob; compressedSize: number }>;
  destroy?: () => Promise<void> | void;
  load: () => Promise<void>;
};

type PyMuPdfModule = {
  PyMuPDF: PyMuPdfConstructor;
};

type PyMuPdfCompressionOptions = {
  images: {
    convertToGray: boolean;
    dpiTarget: number;
    dpiThreshold: number;
    enabled: boolean;
    quality: number;
  };
  save: {
    clean: boolean;
    deflate: boolean;
    garbage: number;
  };
  scrub: {
    metadata: boolean;
    thumbnails: boolean;
  };
  subsetFonts: boolean;
};

const defaultPyMuPdfEngineBaseUrl =
  "https://cdn.jsdelivr.net/npm/@bentopdf/pymupdf-wasm@0.11.14/";

const pymupdfPresets: Record<
  PdfLossyCompressionPresetId,
  { dpiTarget: number; dpiThreshold: number; quality: number }
> = {
  "lossy-1": { dpiTarget: 150, dpiThreshold: 180, quality: 82 },
  "lossy-2": { dpiTarget: 120, dpiThreshold: 150, quality: 72 },
  "lossy-3": { dpiTarget: 96, dpiThreshold: 120, quality: 55 },
  "lossy-4": { dpiTarget: 60, dpiThreshold: 90, quality: 30 },
};

let pymupdfPromise: Promise<InstanceType<PyMuPdfConstructor>> | null = null;

export async function compressWithPyMuPdf({
  bytes,
  presetId,
}: {
  bytes: Uint8Array;
  presetId: PdfLossyCompressionPresetId;
}) {
  const pymupdf = await loadPyMuPdf();

  try {
    const result = await pymupdf.compressPdf(
      new Blob([getBlobPart(bytes)], { type: "application/pdf" }),
      createPyMuPdfCompressionOptions(presetId),
    );
    const output = new Uint8Array(await result.blob.arrayBuffer());

    if (output.byteLength === 0) {
      throw new Error("PyMuPDF compression returned an empty PDF.");
    }

    return output;
  } finally {
    await destroyPyMuPdf(pymupdf);
  }
}

function getBlobPart(bytes: Uint8Array): BlobPart {
  if (
    bytes.buffer instanceof ArrayBuffer &&
    bytes.byteOffset === 0 &&
    bytes.byteLength === bytes.buffer.byteLength
  ) {
    return bytes.buffer;
  }

  return bytes.slice().buffer;
}

function createPyMuPdfCompressionOptions(
  presetId: PdfLossyCompressionPresetId,
): PyMuPdfCompressionOptions {
  const preset = pymupdfPresets[presetId];

  return {
    images: {
      convertToGray: false,
      dpiTarget: preset.dpiTarget,
      dpiThreshold: preset.dpiThreshold,
      enabled: true,
      quality: preset.quality,
    },
    save: {
      clean: true,
      deflate: true,
      garbage: 4,
    },
    scrub: {
      metadata: false,
      thumbnails: true,
    },
    subsetFonts: true,
  };
}

async function loadPyMuPdf() {
  if (pymupdfPromise) {
    return pymupdfPromise;
  }

  pymupdfPromise = loadPyMuPdfModule();

  try {
    return pymupdfPromise;
  } catch (error) {
    pymupdfPromise = null;
    throw error;
  }
}

async function destroyPyMuPdf(pymupdf: InstanceType<PyMuPdfConstructor>) {
  pymupdfPromise = null;

  if (typeof pymupdf.destroy !== "function") {
    return;
  }

  await pymupdf.destroy();
}

async function loadPyMuPdfModule() {
  const baseUrl = getPyMuPdfEngineBaseUrl();
  const module = (await import(
    /* @vite-ignore */ `${baseUrl}dist/index.js`
  )) as PyMuPdfModule;

  if (typeof module.PyMuPDF !== "function") {
    throw new Error("PyMuPDF engine did not expose a PyMuPDF constructor.");
  }

  const pymupdf = new module.PyMuPDF({
    assetPath: `${baseUrl}assets/`,
  });

  await pymupdf.load();

  return pymupdf;
}

function getPyMuPdfEngineBaseUrl() {
  return (
    getOptionalEnvUrl("VITE_PYMUPDF_ENGINE_BASE_URL") ??
    defaultPyMuPdfEngineBaseUrl
  );
}

function getOptionalEnvUrl(key: string) {
  const value = import.meta.env[key];

  if (typeof value !== "string" || value.trim() === "") {
    return undefined;
  }

  return value.endsWith("/") ? value : `${value}/`;
}
