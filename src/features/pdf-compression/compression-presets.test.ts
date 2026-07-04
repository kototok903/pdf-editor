import { describe, expect, it } from "vitest";

import {
  formatByteSize,
  formatCompressionSavings,
  getPdfCompressionPreset,
} from "@/features/pdf-compression/compression-presets";

describe("pdf compression presets", () => {
  it("returns the original preset for unknown preset ids", () => {
    expect(getPdfCompressionPreset("unknown" as never)).toMatchObject({
      engine: "none",
      id: "original",
    });
  });

  it("formats compression savings", () => {
    expect(
      formatCompressionSavings({
        compressedByteLength: 750,
        originalByteLength: 1000,
      }),
    ).toBe("1000 B to 750 B (-25%)");
  });

  it("formats byte sizes", () => {
    expect(formatByteSize(512)).toBe("512 B");
    expect(formatByteSize(1536)).toBe("1.5 KB");
    expect(formatByteSize(2 * 1024 * 1024)).toBe("2.0 MB");
  });
});
