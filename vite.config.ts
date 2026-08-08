import fs from "node:fs";
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vite";

const pdfjsAssetDirectories = [
  "cmaps",
  "iccs",
  "standard_fonts",
  "wasm",
] as const;

const pdfjsAssetRoot = path.resolve(__dirname, "node_modules/pdfjs-dist");

const pdfjsAssetContentTypes: Record<string, string> = {
  ".bcmap": "application/octet-stream",
  ".icc": "application/octet-stream",
  ".js": "text/javascript; charset=utf-8",
  ".pfb": "application/octet-stream",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
};

function aboutPageDevRoutePlugin(): Plugin {
  return {
    name: "about-page-dev-route",
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        const [pathname, search] = request.url?.split("?", 2) ?? [];

        if (pathname === "/about") {
          request.url = `/about/${search ? `?${search}` : ""}`;
        }

        next();
      });
    },
  };
}

function pdfjsAssetsPlugin(): Plugin {
  return {
    name: "pdfjs-assets",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const requestPath = request.url?.split("?")[0] ?? "";
        const assetDirectory = pdfjsAssetDirectories.find((directory) =>
          requestPath.startsWith(`/pdfjs/${directory}/`),
        );

        if (!assetDirectory) {
          next();
          return;
        }

        const relativePath = decodeURIComponent(
          requestPath.slice(`/pdfjs/${assetDirectory}/`.length),
        );
        const assetDirectoryPath = path.join(pdfjsAssetRoot, assetDirectory);
        const assetPath = path.normalize(
          path.join(assetDirectoryPath, relativePath),
        );

        if (
          !assetPath.startsWith(assetDirectoryPath + path.sep) ||
          !fs.existsSync(assetPath) ||
          !fs.statSync(assetPath).isFile()
        ) {
          next();
          return;
        }

        response.setHeader("Cache-Control", "public, max-age=31536000");
        response.setHeader(
          "Content-Type",
          pdfjsAssetContentTypes[path.extname(assetPath)] ??
            "application/octet-stream",
        );
        fs.createReadStream(assetPath).pipe(response);
      });
    },
    generateBundle() {
      for (const directory of pdfjsAssetDirectories) {
        const directoryPath = path.join(pdfjsAssetRoot, directory);
        const files = fs.readdirSync(directoryPath, { recursive: true });

        for (const file of files) {
          if (typeof file !== "string") {
            continue;
          }

          const filePath = path.join(directoryPath, file);

          if (!fs.statSync(filePath).isFile()) {
            continue;
          }

          this.emitFile({
            fileName: `pdfjs/${directory}/${file}`,
            source: fs.readFileSync(filePath),
            type: "asset",
          });
        }
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig(() => {
  const isAgplCompressionEnabled = process.env.VITE_ENABLE_AGPL === "true";

  return {
    build: {
      rolldownOptions: {
        input: {
          about: path.resolve(__dirname, "about/index.html"),
          main: path.resolve(__dirname, "index.html"),
        },
      },
    },
    plugins: [
      aboutPageDevRoutePlugin(),
      react(),
      tailwindcss(),
      pdfjsAssetsPlugin(),
    ],
    resolve: {
      alias: {
        "@/features/pdf-compression/pymupdf-engine": path.resolve(
          __dirname,
          isAgplCompressionEnabled
            ? "./src/features/pdf-compression/engines/pymupdf-agpl/compress-with-pymupdf.ts"
            : "./src/features/pdf-compression/engines/pymupdf-mit-stub/compress-with-pymupdf.ts",
        ),
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
