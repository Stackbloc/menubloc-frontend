import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// A-MENUBOT: source-level contracts for the diner status banner and the Menubot brand-versus-location wiring.
const read = (rel) => fs.readFileSync(path.resolve(__dirname, "../../..", rel), "utf8");

describe("A-MENUBOT website contracts", () => {
  it("the capture page reads the server's submission status and shows it", () => {
    const src = read("src/pages/MenuCapturePage.jsx");
    expect(src).toMatch(/submission: json\.submission \|\| null/);
    expect(src).toMatch(/data-testid="submission-status"/);
    expect(src).toMatch(/captureStatus\.submission\.message/);
  });

  it("the Menubot owner page asks the server whether the activity needs a store and reuses the existing store picker", () => {
    const src = read("src/pages/owner/OwnerKnowledgeBot.jsx");
    expect(src).toMatch(/<BrandOrLocationChoice/);
    expect(src).toMatch(/activity=\{isPriceMode\(form\.update_mode\) \? "store_prices" : "menu_content"\}/);
    expect(src).toMatch(/<OwnerBrandStorePicker/);
  });

  it("the operator and owner verification screens share one panel", () => {
    expect(read("src/pages/operator/OperatorMenuVerification.jsx")).toMatch(/HeldMenuVerificationPanel/);
    expect(read("src/pages/owner/OwnerMenuVerification.jsx")).toMatch(/HeldMenuVerificationPanel/);
  });
});
