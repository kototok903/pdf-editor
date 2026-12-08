import { describe, expect, it } from "vitest";

import type { ImageAsset } from "@/features/editor/editor-types";
import {
  findSupportedImageMimeType,
  getRecentImageAssets,
  isSupportedImageFileName,
  isSupportedImageMimeType,
  supportedImageAcceptValue,
  supportedImageTypeListLabel,
} from "@/features/editor/lib/image-asset-utils";

describe("image asset helpers", () => {
  it("recognizes the shared supported image MIME types", () => {
    expect(isSupportedImageMimeType("image/png")).toBe(true);
    expect(isSupportedImageMimeType("image/jpeg")).toBe(true);
    expect(isSupportedImageMimeType("image/jpg")).toBe(true);
    expect(isSupportedImageMimeType("image/webp")).toBe(true);
    expect(isSupportedImageMimeType("image/gif")).toBe(true);
    expect(isSupportedImageMimeType("image/svg+xml")).toBe(true);
    expect(isSupportedImageMimeType("image/bmp")).toBe(false);
  });

  it("finds the first supported image MIME type and ignores app clipboard data", () => {
    expect(
      findSupportedImageMimeType([
        "application/x.pdf-editor-overlay+json",
        "image/webp",
        "image/png",
      ]),
    ).toBe("image/webp");
    expect(findSupportedImageMimeType(["text/plain", "image/bmp"])).toBeNull();
  });

  it("recognizes supported image file extensions", () => {
    expect(isSupportedImageFileName("scan.PNG")).toBe(true);
    expect(isSupportedImageFileName("signature.svg")).toBe(true);
    expect(isSupportedImageFileName("photo.bmp")).toBe(false);
  });

  it("exposes shared labels for UI messages and file inputs", () => {
    expect(supportedImageTypeListLabel).toBe("PNG, JPG, WebP, GIF, SVG");
    expect(supportedImageAcceptValue).toContain("image/png");
    expect(supportedImageAcceptValue).toContain(".svg");
  });

  it("lists duplicate images once in recents and keeps signatures separate", () => {
    const imageAssets = [
      createImageAsset({ id: "image-new" }),
      createImageAsset({ id: "signature", source: "signature" }),
      createImageAsset({ id: "image-old", source: "url" }),
      createImageAsset({ id: "other", sha256Signature: "signature-2" }),
    ];

    expect(
      getRecentImageAssets(imageAssets, "image").map((asset) => asset.id),
    ).toEqual(["image-new", "other"]);
    expect(
      getRecentImageAssets(imageAssets, "signature").map((asset) => asset.id),
    ).toEqual(["signature"]);
  });

  it("keeps an image hidden from recents when an older duplicate is visible", () => {
    const imageAssets = [
      createImageAsset({ id: "image-new", isHiddenFromRecents: true }),
      createImageAsset({ id: "image-old" }),
    ];

    expect(getRecentImageAssets(imageAssets, "image")).toEqual([]);
  });
});

function createImageAsset(patch: Partial<ImageAsset> = {}): ImageAsset {
  return {
    bytes: new Uint8Array([1, 2, 3]).buffer,
    formatLabel: "PNG",
    height: 80,
    id: "image-1",
    isHiddenFromRecents: false,
    mimeType: "image/png",
    name: "image.png",
    objectUrl: "blob:image-1",
    sha256Signature: "signature-1",
    source: "upload",
    width: 120,
    ...patch,
  };
}
