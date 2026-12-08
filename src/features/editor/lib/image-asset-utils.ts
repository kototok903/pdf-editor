import type { ImageAsset } from "@/features/editor/editor-types";
import { arrayBufferToHex } from "@/lib/binary-utils";

export const supportedImageTypes = [
  { extensions: [".png"], label: "PNG", mimeTypes: ["image/png"] },
  {
    extensions: [".jpg", ".jpeg"],
    label: "JPG",
    mimeTypes: ["image/jpeg", "image/jpg"],
  },
  { extensions: [".webp"], label: "WebP", mimeTypes: ["image/webp"] },
  { extensions: [".gif"], label: "GIF", mimeTypes: ["image/gif"] },
  { extensions: [".svg"], label: "SVG", mimeTypes: ["image/svg+xml"] },
] as const;
const supportedImageMimeTypes = supportedImageTypes.flatMap(
  (imageType) => imageType.mimeTypes,
);
const supportedImageExtensions = supportedImageTypes.flatMap(
  (imageType) => imageType.extensions,
);
export const supportedImageAcceptValue = [
  ...supportedImageMimeTypes,
  ...supportedImageExtensions,
].join(",");
export const supportedImageTypeListLabel = supportedImageTypes
  .map((imageType) => imageType.label)
  .join(", ");
const imageMimeTypeLabels: Record<string, string> = Object.fromEntries(
  supportedImageTypes.flatMap((imageType) =>
    imageType.mimeTypes.map((mimeType) => [mimeType, imageType.label]),
  ),
);

export type ImageAssetInput = {
  blob: Blob;
  name: string;
  sha256Signature?: string;
  source: ImageAsset["source"];
};

export async function fetchImageFromUrl(
  url: string,
): Promise<{ blob: Blob; name: string }> {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Unable to load image (${response.status}).`);
  }

  const blob = await response.blob();

  if (!isSupportedImageMimeType(blob.type)) {
    throw new Error(
      `The URL did not return a supported image. Supported types: ${supportedImageTypeListLabel}.`,
    );
  }

  return { blob, name: getFileNameFromUrl(url) };
}

export async function createImageAsset({
  blob,
  name,
  sha256Signature,
  source,
}: ImageAssetInput): Promise<ImageAsset> {
  const objectUrl = URL.createObjectURL(blob);

  try {
    const { height, width } = await loadImageDimensions(objectUrl);

    return {
      bytes: await blob.arrayBuffer(),
      formatLabel: getImageFormatLabel(blob.type, name),
      height,
      id: crypto.randomUUID(),
      isHiddenFromRecents: false,
      mimeType: blob.type || "application/octet-stream",
      name,
      objectUrl,
      sha256Signature:
        sha256Signature ?? (await createImageSha256Signature(blob)),
      source,
      width,
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

/**
 * Images and signatures are deduplicated separately, because they are listed
 * separately: the same bytes can be both a recent image and a signature.
 */
export function getImageAssetDedupeKey({
  sha256Signature,
  source,
}: Pick<ImageAsset, "sha256Signature" | "source">) {
  return `${source === "signature" ? "signature" : "image"}:${sha256Signature}`;
}

/**
 * Returns the assets to list as recents, without repeating the same image.
 * Duplicates stay in the full asset list, since overlays may reference them.
 * The most recent duplicate decides whether the image is hidden.
 */
export function getRecentImageAssets(
  imageAssets: readonly ImageAsset[],
  kind: "image" | "signature",
) {
  const seenDedupeKeys = new Set<string>();

  return imageAssets.filter((asset) => {
    const dedupeKey = getImageAssetDedupeKey(asset);

    if (
      (asset.source === "signature") !== (kind === "signature") ||
      seenDedupeKeys.has(dedupeKey)
    ) {
      return false;
    }

    seenDedupeKeys.add(dedupeKey);

    return !asset.isHiddenFromRecents;
  });
}

export function getImageMetadataLabel(asset: ImageAsset) {
  if (asset.formatLabel === "SVG") {
    return asset.formatLabel;
  }

  return `${asset.formatLabel}, ${asset.width}x${asset.height}`;
}

function getImageFormatLabel(mimeType: string, name: string) {
  const label = imageMimeTypeLabels[mimeType];

  if (label) {
    return label;
  }

  const extension = name.split(".").pop()?.toUpperCase();

  return extension || "Image";
}

export function findSupportedImageMimeType(mimeTypes: readonly string[]) {
  return (
    mimeTypes.find((mimeType) => isSupportedImageMimeType(mimeType)) ?? null
  );
}

export function isSupportedImageMimeType(mimeType: string) {
  return supportedImageMimeTypes.includes(
    mimeType as (typeof supportedImageMimeTypes)[number],
  );
}

export function isSupportedImageFileName(fileName: string) {
  const normalizedFileName = fileName.toLowerCase();

  return supportedImageExtensions.some((extension) =>
    normalizedFileName.endsWith(extension),
  );
}

function getFileNameFromUrl(url: string) {
  try {
    const pathName = new URL(url).pathname;
    const fileName = pathName.split("/").filter(Boolean).at(-1);

    return fileName ? decodeURIComponent(fileName) : "image";
  } catch {
    return "image";
  }
}

export function getClipboardImageName(mimeType: string) {
  const extension = mimeType.split("/").at(1);

  return extension ? `Pasted image.${extension}` : "Pasted image";
}

export async function createImageSha256Signature(blob: Blob) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await blob.arrayBuffer(),
  );

  return arrayBufferToHex(digest);
}

function loadImageDimensions(objectUrl: string) {
  return new Promise<{ height: number; width: number }>((resolve, reject) => {
    const image = new Image();

    image.onload = () => {
      resolve({
        height: image.naturalHeight || 120,
        width: image.naturalWidth || 160,
      });
    };
    image.onerror = () => {
      reject(new Error("Unable to decode image."));
    };
    image.src = objectUrl;
  });
}
