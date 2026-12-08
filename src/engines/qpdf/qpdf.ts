import { createQpdfRunner } from "qpdf-run";

const defaultQpdfEngineBaseUrl = "/qpdf-run/";

export function compressWithQpdf(bytes: Uint8Array) {
  return runQpdf(bytes, [
    "--decode-level=generalized",
    "--compression-level=9",
    "--compress-streams=y",
    "--object-streams=generate",
  ]);
}

/**
 * Removes encryption from a PDF that opens without a password, such as one
 * that is encrypted only to restrict printing or editing.
 */
export function decryptWithQpdf(bytes: Uint8Array) {
  return runQpdf(bytes, ["--decrypt"]);
}

async function runQpdf(bytes: Uint8Array, options: string[]) {
  const qpdfEngineUrls = getQpdfEngineUrls();
  const qpdf = await createQpdfRunner({
    qpdfJsUrl: qpdfEngineUrls.qpdfJsUrl,
    timeoutMs: 60_000,
    wasmUrl: qpdfEngineUrls.wasmUrl,
    workerUrl: qpdfEngineUrls.workerUrl,
  });

  try {
    return await qpdf.runOne({
      args: [...options, "--", "input.pdf", "output.pdf"],
      input: bytes,
      inputName: "input.pdf",
      outputName: "output.pdf",
    });
  } finally {
    await qpdf.destroy();
  }
}

function getQpdfEngineUrls() {
  const baseUrl =
    getOptionalEnvUrl("VITE_QPDF_ENGINE_BASE_URL") ?? defaultQpdfEngineBaseUrl;

  return {
    qpdfJsUrl: `${baseUrl}vendor/qpdf/lib/qpdf.js`,
    wasmUrl: `${baseUrl}vendor/qpdf/lib/qpdf.wasm`,
    workerUrl: `${baseUrl}src/worker.js`,
  };
}

function getOptionalEnvUrl(key: string) {
  const value = import.meta.env[key];

  if (typeof value !== "string" || value.trim() === "") {
    return undefined;
  }

  return value.endsWith("/") ? value : `${value}/`;
}
