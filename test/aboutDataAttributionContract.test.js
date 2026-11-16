/**
 * 🔴 DATA ATTRIBUTION CONTRACT (Andre, 2026-11-16)
 * Rule: docs/guardrails/2026-11-16_data-attribution-contract.md (workspace root)
 *
 * Franchise location data comes from SimpleMaps.com, whose license requires a
 * visible credit with a link. The credit lives on the About page (/about).
 * No agent may remove, hide, reword or move it, or edit this test to make it
 * pass, without Andre's explicit current-turn approval.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const about = fs.readFileSync(path.join(root, "src/pages/AboutMenuply.jsx"), "utf8");

function attributionBlock() {
  const start = about.indexOf('data-protected="data-attribution-simplemaps"');
  assert.ok(start > -1, "About page must keep the protected SimpleMaps attribution paragraph");
  const end = about.indexOf("</p>", start);
  assert.ok(end > start, "attribution paragraph must be closed");
  return about.slice(start, end);
}

test("About page keeps the SimpleMaps data credit", () => {
  const block = attributionBlock();
  assert.match(block, /t\("about\.dataAttributionPrefix", "Certain data provided to Menuply by "\)/);
  assert.match(block, /href="https:\/\/simplemaps\.com\/data\/businesses"/);
  assert.match(block, />\s*SimpleMaps\.com\s*</);
  assert.match(block, /t\("about\.dataAttributionSuffix", "\."\)/);
});

test("attribution is not hidden", () => {
  const block = attributionBlock();
  assert.doesNotMatch(block, /display:\s*["']?none|visibility:\s*["']?hidden|\bhidden\b|aria-hidden/);
});

test("About route still renders AboutMenuply", () => {
  const app = fs.readFileSync(path.join(root, "src/App.jsx"), "utf8");
  assert.match(app, /AboutMenuply/);
});

test("no translation blanks out the credit", () => {
  const i18nDir = path.join(root, "src/i18n");
  for (const file of fs.readdirSync(i18nDir)) {
    const text = fs.readFileSync(path.join(i18nDir, file), "utf8");
    const m = text.match(/["']?about\.dataAttributionPrefix["']?\s*:\s*["']([^"']*)["']/g) || [];
    for (const hit of m) {
      assert.doesNotMatch(hit, /:\s*["']\s*["']$/, `${file} must not set an empty attribution prefix`);
    }
  }
});
