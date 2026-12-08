export type PyMuPdfImageCompressionOptions = {
  /** Resolution that oversized images are downsampled to. */
  dpiTarget: number;
  /** Images above this resolution are downsampled. */
  dpiThreshold: number;
  /** JPEG quality from 1 to 100. */
  quality: number;
};

export type PyMuPdfCompressionInput = {
  bytes: Uint8Array;
  images: PyMuPdfImageCompressionOptions;
};
