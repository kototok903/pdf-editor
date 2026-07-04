/// <reference types="vite/client" />

declare module "@fontsource/*";

interface ImportMetaEnv {
  readonly VITE_ENABLE_AGPL?: string;
  readonly VITE_PYMUPDF_ENGINE_BASE_URL?: string;
  readonly VITE_QPDF_ENGINE_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
