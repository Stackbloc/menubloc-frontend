/**
 * Operator Photo Import (2026-12-21): the operator panel reuses the owner
 * Photo Bot workspace. No second importer UI, no new endpoints beyond the
 * restaurant-scoped operator mirror, nothing touching Operator Login.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

describe("operator photo import reuses the owner Photo Bot", () => {
  it("both pages render the one shared workspace", () => {
    assert.match(read("src/pages/owner/OwnerPhotoBot.jsx"), /components\/photoBot\/PhotoBotWorkspace\.jsx/);
    assert.match(read("src/pages/operator/OperatorPhotoImport.jsx"), /components\/photoBot\/PhotoBotWorkspace\.jsx/);
    const workspace = read("src/components/photoBot/PhotoBotWorkspace.jsx");
    assert.doesNotMatch(workspace, /ownerApi\.js|OwnerContext|operatorApi\.js/, "workspace stays endpoint-agnostic");
    assert.match(workspace, /Only use photos the restaurant owns or has permission to use/);
  });

  it("owner wrapper keeps the owner endpoints and restaurant context", () => {
    const src = read("src/pages/owner/OwnerPhotoBot.jsx");
    for (const fn of ["previewPhotoBotImport", "applyPhotoBotImport", "previewPhotoBotUpload", "applyPhotoBotUpload", "previewPhotoBotHelper", "applyPhotoBotHelper", "searchMenuConsoleRestaurants"]) {
      assert.match(src, new RegExp(fn));
    }
    assert.match(src, /setActiveRestaurant/);
    assert.match(src, /helperPath="\/owner\/photo-bot"/);
  });

  it("operator client calls only the restaurant-scoped operator mirror", () => {
    const api = read("src/lib/operatorApi.js");
    assert.match(api, /\/operator\/restaurants\/\$\{encodeURIComponent\(rid\)\}\/photo-import\/\$\{action\}/);
    for (const a of ["preview", "apply", "upload-preview", "upload-apply", "helper-preview", "helper-apply"]) {
      assert.match(api, new RegExp(`"${a}"`));
    }
    assert.doesNotMatch(api.split("Photo Import (same importer")[1].split("export const patchMenuItemPhoto")[0], /\/api\/owner/);
  });

  it("operator page works only on the selected restaurant (no search, no switching) and respects the plan benefit", () => {
    const src = read("src/pages/operator/OperatorPhotoImport.jsx");
    assert.match(src, /selectedRestaurant/);
    assert.match(src, /hasBenefit\("menu_item_photos"\)/);
    assert.doesNotMatch(src, /searchRestaurants|searchMenuConsole/);
    assert.match(src, /key=\{rid\}/, "switching restaurant remounts so previews never cross restaurants");
  });

  it("route and nav entry exist; Operator Login is not part of this change", () => {
    assert.match(read("src/App.jsx"), /path="\/operator\/photo-import"[^\n]*<OperatorRoute><OperatorPhotoImport \/>/);
    assert.match(read("src/pages/operator/OperatorLayout.jsx"), /to: "\/operator\/photo-import"/);
  });

  it("bookmark opens the page it was built for", () => {
    const helper = read("src/lib/photoBotHelper.js");
    assert.match(helper, /buildPhotoBotBookmarklet\(origin, helperPath = "\/owner\/photo-bot"\)/);
    assert.match(helper, /origin \+ helperPath \+ "\?helper=1"/);
  });
});
