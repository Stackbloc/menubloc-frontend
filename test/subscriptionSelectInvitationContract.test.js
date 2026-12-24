/**
 * Contract: paid restaurant plans are retired (Andre, 2026-12-23).
 * /restaurant/subscription is a pass-through that records the free account;
 * no screen offers, prices or starts a paid restaurant plan.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("signup plan step records the free account and offers nothing to buy", () => {
  const src = read("src/pages/SubscriptionSelect.jsx");
  assert.match(src, /FREE_PLAN_CODE/);
  assert.doesNotMatch(src, /checkout-session|CHECKOUT_PRICE_LABELS|founders|\$\d/i);
});

test("subscription screens and links are gone", () => {
  const app = read("src/App.jsx");
  assert.doesNotMatch(app, /path="\/(operator\/subscription|owner\/revenue|owner\/subscription-designer|crm\/subscriptions|restaurant\/subscription-terms)/);
  assert.match(app, /path="\/restaurant\/subscription"/);
  for (const rel of [
    "src/pages/owner/OwnerLayout.jsx",
    "src/pages/crm/CrmLayout.jsx",
    "src/pages/operator/OperatorMyAccount.jsx",
    "src/pages/operator/OperatorMenuEditor.jsx",
    "src/pages/operator/OperatorProfileEditor.jsx",
    "src/pages/operator/OperatorDisplaySettings.jsx",
    "src/pages/PdfUploadPage.jsx",
    "src/lib/foodTruckOnboarding.js",
  ]) {
    assert.doesNotMatch(read(rel), /["'`]\/(operator\/subscription|owner\/subscription-designer|crm\/subscriptions)/, rel);
  }
});
