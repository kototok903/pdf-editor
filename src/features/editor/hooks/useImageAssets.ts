import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { ImageAsset } from "@/features/editor/editor-types";
import {
  createImageAsset,
  createImageSha256Signature,
  fetchImageFromUrl,
  getClipboardImageName,
  getImageAssetDedupeKey,
  getRecentImageAssets,
  type ImageAssetInput,
} from "@/features/editor/lib/image-asset-utils";

export function useImageAssets() {
  const [imageAssets, setImageAssets] = useState<ImageAsset[]>([]);
  // The source of truth for the asset list. `imageAssets` is its copy for
  // rendering, which is only updated on the next render.
  const imageAssetsRef = useRef<ImageAsset[]>([]);
  // Assets that are still being created, so that adding the same image again
  // in the meantime reuses the asset instead of creating a duplicate.
  const pendingImageAssetsRef = useRef<Map<string, Promise<ImageAsset>>>(
    new Map(),
  );

  const updateImageAssets = useCallback(
    (getNextAssets: (currentAssets: ImageAsset[]) => ImageAsset[]) => {
      imageAssetsRef.current = getNextAssets(imageAssetsRef.current);
      setImageAssets(imageAssetsRef.current);
    },
    [],
  );

  useEffect(() => {
    return () => {
      for (const asset of imageAssetsRef.current) {
        URL.revokeObjectURL(asset.objectUrl);
      }
    };
  }, []);

  const replaceImageAssets = useCallback(
    (nextAssets: ImageAsset[]) => {
      updateImageAssets((currentAssets) => {
        revokeReplacedImageAssetObjectUrls(currentAssets, nextAssets);

        return nextAssets;
      });
    },
    [updateImageAssets],
  );

  const addImageAsset = useCallback(
    async (input: ImageAssetInput) => {
      const sha256Signature =
        input.sha256Signature ?? (await createImageSha256Signature(input.blob));
      const dedupeKey = getImageAssetDedupeKey({
        sha256Signature,
        source: input.source,
      });
      // No `await` may separate this lookup from registering the new asset
      // as pending below.
      const existingAsset =
        imageAssetsRef.current.find(
          (asset) => getImageAssetDedupeKey(asset) === dedupeKey,
        ) ?? pendingImageAssetsRef.current.get(dedupeKey);

      if (existingAsset) {
        const { id } = await existingAsset;

        updateImageAssets((currentAssets) =>
          moveImageAssetToTop(currentAssets, id),
        );

        return existingAsset;
      }

      const pendingAsset = createImageAsset({ ...input, sha256Signature });

      pendingImageAssetsRef.current.set(dedupeKey, pendingAsset);

      try {
        const asset = await pendingAsset;

        updateImageAssets((currentAssets) => [asset, ...currentAssets]);

        return asset;
      } finally {
        pendingImageAssetsRef.current.delete(dedupeKey);
      }
    },
    [updateImageAssets],
  );

  const addImageFile = useCallback(
    (file: File) =>
      addImageAsset({
        blob: file,
        name: file.name || "image",
        source: "upload",
      }),
    [addImageAsset],
  );

  const addImageBlob = useCallback(
    (blob: Blob, sha256Signature?: string) =>
      addImageAsset({
        blob,
        name: getClipboardImageName(blob.type),
        sha256Signature,
        source: "clipboard",
      }),
    [addImageAsset],
  );

  const addImageUrl = useCallback(
    async (url: string) =>
      addImageAsset({ ...(await fetchImageFromUrl(url)), source: "url" }),
    [addImageAsset],
  );

  const addSignatureBlob = useCallback(
    (blob: Blob, name = "Signature.png") =>
      addImageAsset({ blob, name, source: "signature" }),
    [addImageAsset],
  );

  const hideImageAssetFromRecents = useCallback(
    (assetId: string) => {
      updateImageAssets((currentAssets) =>
        currentAssets.map((asset) =>
          asset.id === assetId
            ? { ...asset, isHiddenFromRecents: true }
            : asset,
        ),
      );
    },
    [updateImageAssets],
  );

  const showImageAssetInRecents = useCallback(
    (assetId: string) => {
      updateImageAssets((currentAssets) =>
        moveImageAssetToTop(currentAssets, assetId),
      );
    },
    [updateImageAssets],
  );

  const recentImageAssets = useMemo(
    () => getRecentImageAssets(imageAssets, "image"),
    [imageAssets],
  );
  const recentSignatureAssets = useMemo(
    () => getRecentImageAssets(imageAssets, "signature"),
    [imageAssets],
  );

  return {
    addImageBlob,
    addImageFile,
    addImageUrl,
    addSignatureBlob,
    hideImageAssetFromRecents,
    imageAssets,
    replaceImageAssets,
    recentImageAssets,
    recentSignatureAssets,
    showImageAssetInRecents,
  };
}

function moveImageAssetToTop(imageAssets: ImageAsset[], assetId: string) {
  const asset = imageAssets.find((currentAsset) => currentAsset.id === assetId);

  if (!asset) {
    return imageAssets;
  }

  return [
    { ...asset, isHiddenFromRecents: false },
    ...imageAssets.filter((currentAsset) => currentAsset.id !== assetId),
  ];
}

function revokeReplacedImageAssetObjectUrls(
  currentAssets: ImageAsset[],
  nextAssets: ImageAsset[],
) {
  const nextObjectUrls = new Set(nextAssets.map((asset) => asset.objectUrl));

  for (const asset of currentAssets) {
    if (!nextObjectUrls.has(asset.objectUrl)) {
      URL.revokeObjectURL(asset.objectUrl);
    }
  }
}
