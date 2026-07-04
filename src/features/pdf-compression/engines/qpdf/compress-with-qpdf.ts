import { createQpdfRunner } from "qpdf-run";

const qpdfWorkerUrl = new URL("qpdf-run/worker", import.meta.url).href;
const qpdfJsUrl = new URL("qpdf-run/qpdf.js", import.meta.url).href;
const qpdfWasmUrl = new URL("qpdf-run/qpdf.wasm", import.meta.url).href;

export async function compressWithQpdf(bytes: Uint8Array) {
  const qpdfEngineUrls = getQpdfEngineUrls();
  const qpdf = await createQpdfRunner({
    qpdfJsUrl: qpdfEngineUrls.qpdfJsUrl,
    timeoutMs: 60_000,
    wasmUrl: qpdfEngineUrls.wasmUrl,
    workerUrl: qpdfEngineUrls.workerUrl,
  });

  try {
    return await qpdf.runOne({
      args: [
        "--decode-level=generalized",
        "--compression-level=9",
        "--compress-streams=y",
        "--object-streams=generate",
        "--",
        "input.pdf",
        "output.pdf",
      ],
      input: bytes,
      inputName: "input.pdf",
      outputName: "output.pdf",
    });
  } finally {
    await qpdf.destroy();
  }
}

function getQpdfEngineUrls() {
  const baseUrl = getOptionalEnvUrl("VITE_QPDF_ENGINE_BASE_URL");

  if (!baseUrl) {
    return {
      qpdfJsUrl,
      wasmUrl: qpdfWasmUrl,
      workerUrl: qpdfWorkerUrl,
    };
  }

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
