import { describe, expect, it } from "vitest";
import { canOpenInTab, DOWNLOAD_ONLY, safeBlobType } from "./safe-type";

describe("safeBlobType", () => {
  it("keeps types that can't run script", () => {
    for (const type of ["application/pdf", "text/plain", "image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime", "audio/mpeg"]) {
      expect(safeBlobType(type)).toBe(type);
    }
  });

  it("drops parameters and case", () => {
    expect(safeBlobType("Text/Plain; charset=utf-8")).toBe("text/plain");
    expect(safeBlobType(" IMAGE/JPEG ")).toBe("image/jpeg");
  });

  it("downloads anything that could run script", () => {
    for (const type of [
      "text/html",
      "TEXT/HTML; charset=utf-8",
      "image/svg+xml",
      "application/xhtml+xml",
      "application/xml",
      "text/xml",
      "application/javascript",
      "text/javascript",
      "multipart/x-mixed-replace",
      "application/x-shockwave-flash",
    ]) {
      expect(safeBlobType(type)).toBe(DOWNLOAD_ONLY);
    }
  });

  it("downloads unknown, empty and malformed types", () => {
    for (const type of ["", "application/zip", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "video/", "video/mp4 text/html", "image/jpeg,text/html"]) {
      expect(safeBlobType(type)).toBe(DOWNLOAD_ONLY);
    }
  });
});

describe("canOpenInTab", () => {
  it("opens PDFs and photos, downloads the rest", () => {
    expect(canOpenInTab("application/pdf")).toBe(true);
    expect(canOpenInTab("image/png")).toBe(true);
    expect(canOpenInTab("text/html")).toBe(false);
    expect(canOpenInTab("image/svg+xml")).toBe(false);
  });
});
