/**
 * Contract: Terms of Use Restaurant Partner Terms match commission-first messaging.
 * Version must stay in sync with BE src/lib/legalConsent.js TERMS_VERSION.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const legal = fs.readFileSync(path.join(root, "src/content/legal.js"), "utf8");

test("Terms version matches the backend's current id (R-031, 2026-12-16: was 09_20, text changed since without the id moving)", () => {
  assert.match(legal, /consumerTerms:\s*"terms_of_use_v2026_11_12"/);
  // The displayed effectiveDate text is a separate, pre-existing mismatch
  // (currently "November 8, 2026" on the live page) not touched by this fix.
});

test("Restaurant Partner Terms: commission-first, no $0 subscription plan framing", () => {
  assert.match(
    legal,
    /marketplace commission on transactions generated through Menuply/
  );
  assert.match(
    legal,
    /Participation on Menuply does not require a subscription fee unless the restaurant separately elects a paid option/
  );
  assert.match(
    legal,
    /marketplace commission for restaurant participation is six percent \(6%\)/
  );
  assert.match(
    legal,
    /Applicable commission rates and fees are disclosed in the product experience/
  );
  assert.doesNotMatch(legal, /free or \$0 subscription plans/);
  assert.doesNotMatch(
    legal,
    /disclosed before the applicable subscription fee amount is shown/
  );
  assert.doesNotMatch(legal, /Standard Plan/);
});
