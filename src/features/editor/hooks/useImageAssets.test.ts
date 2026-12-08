// @vitest-environment jsdom

import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { ImageAsset } from "@/features/editor/editor-types";
import { useImageAssets } from "@/features/editor/hooks/useImageAssets";
import type { ImageAssetInput } from "@/features/editor/lib/image-asset-utils";

const imageAssetUtilsMocks = vi.hoisted(() => ({
  createImageAsset: vi.fn(),
  createImageSha256Signature: vi.fn(),
  fetchImageFromUrl: vi.fn(),
}));

vi.mock("@/features/editor/lib/image-asset-utils", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/features/editor/lib/image-asset-utils")
  >()),
  ...imageAssetUtilsMocks,
}));

describe("useImageAssets", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("reuses the asset when the same image URL is added again", async () => {
    mockImageAssetUtils();
    const { result } = renderHook(() => useImageAssets());

    const firstAsset = await act(() =>
      result.current.addImageUrl("https://example.com/cat.png"),
    );
    const secondAsset = await act(() =>
      result.current.addImageUrl("https://example.com/cat.png"),
    );

    expect(secondAsset.id).toBe(firstAsset.id);
    expect(result.current.imageAssets).toHaveLength(1);
  });

  it("creates one asset when the same image is added twice at once", async () => {
    mockImageAssetUtils();
    const { result } = renderHook(() => useImageAssets());
    const file = new File(["cat"], "cat.png", { type: "image/png" });

    const [firstAsset, secondAsset] = await act(() =>
      Promise.all([
        result.current.addImageFile(file),
        result.current.addImageFile(file),
      ]),
    );

    expect(secondAsset.id).toBe(firstAsset.id);
    expect(imageAssetUtilsMocks.createImageAsset).toHaveBeenCalledOnce();
    expect(result.current.imageAssets).toHaveLength(1);
  });

  it("keeps an image and a signature with the same bytes as separate assets", async () => {
    mockImageAssetUtils();
    const { result } = renderHook(() => useImageAssets());
    const blob = new Blob(["cat"], { type: "image/png" });

    await act(() => result.current.addImageBlob(blob));
    await act(() => result.current.addSignatureBlob(blob));

    expect(result.current.recentImageAssets).toHaveLength(1);
    expect(result.current.recentSignatureAssets).toHaveLength(1);
  });

  it("can add an image again after creating it failed", async () => {
    mockImageAssetUtils();
    imageAssetUtilsMocks.createImageAsset.mockRejectedValueOnce(
      new Error("Unable to decode image."),
    );
    const { result } = renderHook(() => useImageAssets());
    const blob = new Blob(["cat"], { type: "image/png" });

    await expect(result.current.addImageBlob(blob)).rejects.toThrow(
      "Unable to decode image.",
    );
    await act(() => result.current.addImageBlob(blob));

    expect(result.current.imageAssets).toHaveLength(1);
  });

  it("keeps restored assets that share a hash, since overlays reference both", () => {
    const { result } = renderHook(() => useImageAssets());

    act(() => {
      result.current.replaceImageAssets([
        createImageAsset({ id: "image-new" }),
        createImageAsset({ id: "image-old" }),
      ]);
    });

    expect(result.current.imageAssets.map((asset) => asset.id)).toEqual([
      "image-new",
      "image-old",
    ]);
    expect(result.current.recentImageAssets.map((asset) => asset.id)).toEqual([
      "image-new",
    ]);
  });
});

function mockImageAssetUtils() {
  let createdAssetCount = 0;

  imageAssetUtilsMocks.createImageSha256Signature.mockResolvedValue(
    "signature-1",
  );
  imageAssetUtilsMocks.fetchImageFromUrl.mockResolvedValue({
    blob: new Blob(["cat"], { type: "image/png" }),
    name: "cat.png",
  });
  imageAssetUtilsMocks.createImageAsset.mockImplementation(
    async ({ name, sha256Signature, source }: ImageAssetInput) => {
      createdAssetCount += 1;

      return createImageAsset({
        id: `image-${createdAssetCount}`,
        name,
        sha256Signature,
        source,
      });
    },
  );
}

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
