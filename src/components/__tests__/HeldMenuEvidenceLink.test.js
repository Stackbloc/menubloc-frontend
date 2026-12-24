import { describe, expect, it } from "vitest";
import { evidenceHref } from "../HeldMenuVerificationPanel.jsx";

// Package B (2026-12-23): a verifier opens a Menubot submission's archived originals through the existing verification screen.
describe("held menu evidence link", () => {
  it("points the server's relative signed link at the API", () => {
    expect(evidenceHref("/menu-upload/held-menus/evidence/abc.def")).toMatch(/^https?:\/\/.+\/menu-upload\/held-menus\/evidence\/abc\.def$/);
  });
  it("leaves an absolute link and an empty one alone", () => {
    expect(evidenceHref("https://example.com/x.png")).toBe("https://example.com/x.png");
    expect(evidenceHref(null)).toBeNull();
  });
});
