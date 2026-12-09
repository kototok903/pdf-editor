import { describe, expect, it } from "vitest";

import {
  createProjectPath,
  getProjectIdFromPath,
  isProjectPath,
  maskProjectIdInUrl,
} from "@/features/editor/lib/project-route-utils";

describe("project route utils", () => {
  it("creates URL-safe project paths", () => {
    expect(createProjectPath("abc_123-xy")).toBe("/projects/abc_123-xy");
    expect(createProjectPath("project id")).toBe("/projects/project%20id");
  });

  it("reads project ids from project paths", () => {
    expect(getProjectIdFromPath("/projects/abc_123-xy")).toBe("abc_123-xy");
    expect(getProjectIdFromPath("/projects/project%20id")).toBe("project id");
    expect(getProjectIdFromPath("/projects/abc_123-xy/")).toBe("abc_123-xy");
  });

  it("ignores non-project paths and nested project paths", () => {
    expect(getProjectIdFromPath("/")).toBeNull();
    expect(getProjectIdFromPath("/projects")).toBeNull();
    expect(getProjectIdFromPath("/projects/one/two")).toBeNull();
  });

  it("detects project path requests", () => {
    expect(isProjectPath("/projects")).toBe(true);
    expect(isProjectPath("/projects/abc")).toBe(true);
    expect(isProjectPath("/")).toBe(false);
  });

  it("masks project ids in analytics URLs", () => {
    expect(maskProjectIdInUrl("https://pdf.kototok.dev/projects/abc_123")).toBe(
      "https://pdf.kototok.dev/projects/[id]",
    );
    expect(
      maskProjectIdInUrl(
        "https://pdf.kototok.dev/projects/abc_123/?utm_source=x",
      ),
    ).toBe("https://pdf.kototok.dev/projects/[id]?utm_source=x");
    expect(maskProjectIdInUrl("https://pdf.kototok.dev/")).toBe(
      "https://pdf.kototok.dev/",
    );
    expect(maskProjectIdInUrl("https://pdf.kototok.dev/about")).toBe(
      "https://pdf.kototok.dev/about",
    );
  });
});
