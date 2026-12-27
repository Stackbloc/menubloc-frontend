/**
 * The restaurant page defaults to the restaurant workspace. Held lines are reviewed under Menus (2026-12-27);
 * the upload history is secondary.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = fs.readFileSync(path.join(ROOT, "src/pages/owner/OwnerMenuUploads.jsx"), "utf8");

assert.match(src, /label="Restaurant"/);
assert.match(src, /label="All uploads"/);
assert.doesNotMatch(src, /label="OCR Uploads"/);
assert.doesNotMatch(src, /label="Edit Menus"/);
assert.match(src, /return "workspace"/);
assert.match(fs.readFileSync(path.join(ROOT, "src/pages/owner/OwnerMenus.jsx"), "utf8"), /useHeldLineUploads\(\)/);

console.log("ownerMenuManagerUploadFirstContract: ok");
