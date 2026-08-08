import { describe, expect, it } from "vitest";

import {
  defaultEditorDocumentTitle,
  getEditorDocumentTitle,
} from "@/features/editor/hooks/useEditorDocumentTitle";

describe("editor document title", () => {
  it("uses the product title when no project is open", () => {
    expect(getEditorDocumentTitle(null)).toBe(defaultEditorDocumentTitle);
    expect(getEditorDocumentTitle("   ")).toBe(defaultEditorDocumentTitle);
  });

  it("puts the active project display name first", () => {
    expect(getEditorDocumentTitle("Annual Report")).toBe(
      "Annual Report — PDF Editor",
    );
  });
});
