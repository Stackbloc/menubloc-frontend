/**
 * Operator billing client (R-049): My Account's billing overview calls the route the backend
 * actually serves (GET /operator/restaurants/:id/billing), and the three client functions that
 * had no backend route and no callers stay removed.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const api = readFileSync(join(root, "src/lib/operatorApi.js"), "utf8");

describe("operator billing client", () => {
  it("billing overview uses the served route, not /billing/overview", () => {
    assert.match(api, /getBillingOverview = \(rid\) => get\(`\/operator\/restaurants\/\$\{rid\}\/billing`\)/);
    assert.doesNotMatch(api, /billing\/overview/);
  });
  it("dead client functions with no backend route stay removed", () => {
    for (const name of ["syncAdobeUsageCharge", "createUsageInvoice", "getMenuOutput"]) {
      assert.doesNotMatch(api, new RegExp(`export const ${name}\\b`), name);
    }
    assert.doesNotMatch(api, /billing\/usage\//);
  });
  it("every other billing/output client call still exists", () => {
    for (const name of ["openBillingPortal", "getMenuOutputs", "createMenuOutput", "triggerMenuOutputExport", "deleteMenuOutput"]) {
      assert.match(api, new RegExp(`export (const|async function) ${name}\\b`), name);
    }
  });
});
