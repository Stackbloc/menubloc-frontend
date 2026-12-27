/**
 * Owner Restaurant Manager — search-first Add Restaurant contract.
 * One left-nav entry (search); Add only from search; required-field validation.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function read(rel) {
  return readFileSync(join(root, rel), "utf8");
}

describe("owner Add Restaurant restore", () => {
  it("Restaurant Manager nav is one search-first entry (2026-10-20: no separate Add / Profile / Menu Manager)", () => {
    const layout = read("src/pages/owner/OwnerLayout.jsx");
    const section = layout.match(/id:\s*"restaurant-manager"[\s\S]*?id:\s*"bots"/)?.[0] || "";
    // 2026-12-27 (Andre): one door. "Restaurants" lists them and also covers the restaurant page.
    assert.match(section, /to:\s*"\/owner\/restaurant-management", label:\s*"Restaurants", also: RESTAURANT_PAGES/);
    assert.match(layout, /const RESTAURANT_PAGES = \["\/owner\/restaurant-manager"\]/);
    assert.match(section, /to:\s*"\/owner\/menus", label:\s*"Menus"/);
    assert.doesNotMatch(layout, /label:\s*"Profiles & Menus"/);
    assert.match(section, /to:\s*"\/owner\/menu-items", label:\s*"Menu Items"/);
    assert.doesNotMatch(layout.match(/id:\s*"growth"[\s\S]*?id:\s*"support"/)?.[0] || "", /restaurant-management/);
    assert.doesNotMatch(section, /label:\s*"Add Restaurant"/);
    assert.doesNotMatch(section, /label:\s*"Profile Manager"/);
    assert.doesNotMatch(section, /label:\s*"Menu Manager"/);
    const app = read("src/App.jsx");
    assert.match(app, /path="\/owner\/restaurant-manager"[^\n]*<OwnerMenuUploads \/>/);
    assert.match(app, /path="\/owner\/profile-manager" element=\{<RestaurantManagerRedirect section="profile" \/>\}/);
    assert.match(app, /path="\/owner\/menu-manager" element=\{<RestaurantManagerRedirect section="menus" \/>\}/);
  });

  it("Restaurant page shell: no review tab of its own, one shared Add restaurant link", () => {
    const shell = read("src/pages/owner/OwnerMenuUploads.jsx");
    assert.doesNotMatch(shell, /data-testid="owner-add-restaurant"/);
    assert.match(shell, /title="Restaurant"/);
    assert.match(shell, /<AddRestaurantLink \/>/);
    assert.doesNotMatch(shell, /label="Needs review"/);
    assert.match(shell, /workspaceKey/);
  });

  it("found restaurant opens Details · Public profile · Menus; Profile Manager is embedded", () => {
    const ws = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(ws, /data-testid="owner-restaurant-sections"/);
    for (const key of ["details", "profile", "menus"]) assert.match(ws, new RegExp(`key: "${key}"`));
    assert.match(ws, /<OwnerProfileManager key=\{rid\} embedded restaurantId=\{rid\} \/>/);
    assert.match(ws, /const showMenusSection = !existingRestaurant \|\| section === "menus";/);
    assert.match(ws, /<OwnerMleLocations restaurant=\{restaurant\} onChanged=\{refreshRestaurantRow\} \/>/);
    const pm = read("src/pages/owner/OwnerProfileManager.jsx");
    assert.match(pm, /export default function OwnerProfileManager\(\{ embedded = false, restaurantId = null \} = \{\}\)/);
    assert.match(pm, /if \(!embedded\) setSearchParams/);
  });

  it("MLE locations panel: add/edit/main/remove + per-location clusters", () => {
    const panel = read("src/pages/owner/OwnerMleLocations.jsx");
    for (const id of ["mle-locations-panel", "mle-location-add", "mle-location-row", "mle-location-remove", "mle-location-clusters", "mle-location-cluster-add"]) {
      assert.match(panel, new RegExp(`data-testid="${id}"`));
    }
    const api = read("src/lib/ownerApi.js");
    assert.match(api, /\/api\/owner\/menu-console\/restaurants\/\$\{encodeURIComponent\(restaurantId\)\}\/locations/);
    assert.match(api, /\/clusters`, \{ cluster_ids: clusterIds \}/);
  });

  it("finder exposes Add restaurant CTA when search finds nothing (and optional link)", () => {
    const finder = read("src/pages/owner/OwnerMenuRestaurantFinder.jsx");
    assert.match(finder, /onRequestAddRestaurant/);
    assert.match(finder, /data-testid="owner-finder-add-restaurant"/);
    assert.match(finder, /data-testid="owner-finder-empty-results"/);
    assert.match(finder, /data-testid="owner-finder-add-restaurant-link"/);
    // Add only after a search (no add link on an empty finder).
    assert.match(finder, /results\.length > 0 && query\.trim\(\)\.length >= 2 \? \(/);
    assert.match(finder, /No restaurants matched/);
  });

  it("add form is labeled Add Restaurant with client required-field validation", () => {
    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /function missingCreateFields/);
    assert.match(workspace, /Complete required fields before adding/);
    assert.match(workspace, /data-testid="owner-add-restaurant-form"/);
    assert.match(workspace, /data-testid="owner-add-restaurant-submit"/);
    assert.match(workspace, /title=\{existingRestaurant \? "Restaurant Profile" : "Add Restaurant"\}/);
    assert.match(workspace, /\{creatingProfile \? "Adding restaurant…" : !schema \? "Loading…" : "Add Restaurant"\}/);
    for (const field of [
      "Restaurant name",
      "Restaurant type",
      "Street address",
      "City",
      "State",
      "ZIP code",
      "Country",
      "Primary cuisine",
      "Price tier",
      "Subscription plan",
      "Status",
      "Service model",
    ]) {
      assert.match(workspace, new RegExp(field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    }
  });

  it("search-first: Add form only with create=1; Search above form; select-existing on duplicate", () => {
    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /title="Search restaurants"/);
    assert.match(workspace, /onRequestAddRestaurant=\{restaurant \? undefined : openAddRestaurantForm\}/);
    assert.match(workspace, /wantsCreateForm/);
    assert.match(workspace, /showProfileFormCard/);
    assert.match(workspace, /\(isAddingRestaurant && wantsCreateForm\)/);
    assert.match(workspace, /function openAddRestaurantForm/);
    assert.match(workspace, /data-testid="owner-duplicate-restaurant-warning"/);
    assert.match(workspace, /data-testid="owner-select-existing-profile"/);
    assert.match(workspace, /Select existing profile/);
    assert.match(workspace, /onSelectExisting/);
    // Change restaurant returns to search-only (not create=1).
    assert.match(workspace, /Return to search-only panel/);
    const addBranch = workspace.match(/isAddingRestaurant \? \([\s\S]*?\) : \(/)?.[0] || "";
    const finderIdx = addBranch.indexOf("{finderCard}");
    const formIdx = addBranch.indexOf("{profileFormCard}");
    assert.ok(finderIdx >= 0 && formIdx > finderIdx, "Search restaurants must render above Add Restaurant form");
  });

  it("create success shows persistent Restaurant ID and Menu ID", () => {
    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /data-testid="owner-restaurant-created-success"/);
    assert.match(workspace, /Restaurant added successfully|Restaurant created successfully/);
    assert.match(workspace, /Restaurant ID:/);
    assert.match(workspace, /Menu ID:/);
    assert.match(workspace, /loadExistingRestaurant\(restaurant\.id, restaurant, \{ section: "profile" \}\)/);
  });

  it("upload success panel shows Restaurant ID, Menu ID, and parse status", () => {
    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /data-testid="owner-upload-menu-panel"/);
    assert.match(workspace, /data-testid="owner-menu-attached-success"/);
    assert.match(workspace, /Menu attached successfully/);
    assert.match(workspace, /Upload ID:/);
    assert.match(workspace, /parseStatus/);
    assert.match(workspace, /\+ Add Another Menu/);
  });

  it("upload-first workspace accepts multiple PDF/photo files", () => {
    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /title=\{selectedMenuNeedsContent \? "Upload menu" : "Update OCR"\}/);
    assert.match(workspace, /data-testid="owner-menu-upload-photos-input"/);
    assert.match(workspace, /data-testid="owner-menu-upload-pdf-input"/);
    assert.match(workspace, /accept="image\/\*"/);
    assert.match(workspace, /accept="\.pdf,application\/pdf"/);
    assert.doesNotMatch(workspace, /data-testid="owner-menu-upload-input"/);
    assert.doesNotMatch(workspace, /PDF \(usually one\) and\/or photos \(select many\)/);
    assert.match(workspace, /data-testid="owner-menu-upload-size-hint"/);
    assert.match(workspace, /max 100 MB each/);
    assert.match(workspace, /MAX_MENU_UPLOAD_BYTES = 100 \* 1024 \* 1024/);
    assert.match(workspace, /ownerUploadTooLargeMessage/);
    assert.match(workspace, /is too large/);
    assert.match(workspace, /const \[files, setFiles\] = useState\(\[\]\)/);
    assert.match(workspace, /for \(let i = 0; i < files\.length; i \+= 1\)/);
    assert.match(workspace, /submitOwnerMenuFilePdf\(rid, nextFile, \{ menuId: activeMenuId, batchId \}\)/);
    assert.match(workspace, /Update OCR: add PDF or photos/);
    assert.match(workspace, /same-named menu items replace prior versions/);
    assert.match(workspace, /totalSuperseded/);
    assert.match(workspace, /superseded_count/);
    assert.match(workspace, /Replaced \$\{totalSuperseded\} prior same-named/);
    assert.match(workspace, /"Update OCR"/);
    // Initial load still prefers a menu that already has items; tabs show every shell.
    assert.match(workspace, /const withItems = menus\.filter\(\(m\) => Number\(m\.item_count\) > 0\)/);
    assert.match(workspace, /Prefer a menu that already has items/);
    assert.match(workspace, /data-testid="owner-menu-tabs-panel"/);
    assert.match(workspace, /data-testid="owner-menu-tab"/);
    assert.match(workspace, /sortMenusByDisplayPriority/);
    assert.match(workspace, /handleSetPrimaryMenu/);
    assert.match(workspace, /handleReorderMenu/);
    assert.match(workspace, /handleAddMenu/);
    assert.doesNotMatch(workspace, /showImportPanel/);
    const uploadIdx = workspace.indexOf("{uploadCard}");
    const menusIdx = workspace.indexOf("{menusCard}");
    assert.ok(uploadIdx >= 0 && menusIdx > uploadIdx, "Upload card must render before menus list");
  });

  it("create API client still posts to menu-console restaurants", () => {
    const api = read("src/lib/ownerApi.js");
    assert.match(api, /post\("\/api\/owner\/menu-console\/restaurants"/);
  });

  it("owner PDF/photo upload passes menu_id and switches to public_menu_id", () => {
    const api = read("src/lib/ownerApi.js");
    assert.match(api, /submitOwnerMenuFilePdf = \(restaurantId, file, opts = \{\}\)/);
    assert.match(api, /form\.append\("menu_id"/);
    assert.match(api, /postFormData\("\/menu-upload\/pdf"/);

    const workspace = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(workspace, /submitOwnerMenuFilePdf\(rid, nextFile, \{ menuId: activeMenuId, batchId \}\)/);
    assert.match(workspace, /json\.public_menu_id/);
    assert.match(workspace, /reloadMenus\(publicMenuId\)/);
    assert.match(workspace, /importParsedToMenuDraft\(lastUploadId, \{ publicMenuId: activeMenuId \}\)/);
    assert.match(
      workspace,
      /uploadMenuId !== Number\(mid\)[\s\S]*unpublishMenuConsoleMenu/
    );
  });

  it("Add Restaurant and Edit Profile share a cluster picker; edit saves only a changed full set", () => {
    const api = read("src/lib/ownerApi.js");
    assert.match(api, /\/api\/owner\/menu-console\/clusters\/available/);
    assert.match(api, /\/api\/owner\/menu-console\/restaurants\/\$\{[^}]+\}\/clusters/);
    assert.match(api, /method:\s*"PUT"[\s\S]*?cluster_ids:\s*clusterIds/);

    const ws = read("src/pages/owner/OwnerMenuCreateWorkspace.jsx");
    assert.match(ws, /function ClusterPicker/);
    assert.match(ws, /data-testid="owner-add-restaurant-cluster"/);
    assert.match(ws, /data-testid="owner-restaurant-cluster-chip"/);
    // Shown on create, and on edit only when the backend returned the full membership list.
    assert.match(ws, /\{\(!existingRestaurant \|\| ownerClusterIds\(restaurant\)\) && \(/);
    assert.match(ws, /if \(!Array\.isArray\(r\.owner_clusters\)\) return null;/);
    // Optional: not a required create field.
    const missingFn = ws.match(/function missingCreateFields[\s\S]*?\n}\n/)?.[0] || "";
    assert.doesNotMatch(missingFn, /cluster/i);

    // Create: assign after the restaurant exists, only when clusters were chosen.
    const createFn = ws.match(/async function createProfile[\s\S]*?\n  }\n/)?.[0] || "";
    const createIdx = createFn.indexOf("await createMenuConsoleRestaurant(payload)");
    const assignIdx = createFn.indexOf("await setMenuConsoleRestaurantClusters(data.restaurant.id, clusterIds)");
    assert.ok(createIdx >= 0 && assignIdx > createIdx);
    assert.match(createFn, /if \(clusterIds\.length && data\?\.restaurant\?\.id\)/);
    assert.match(ws, /data-testid="owner-add-restaurant-cluster-notice"/);

    // Edit: cluster_ids never rides along via ...profile; sent only when owner_clusters loaded and changed.
    const saveFn = ws.match(/async function saveExistingProfile[\s\S]*?\n  }\n/)?.[0] || "";
    assert.match(saveFn, /const \{ cluster_ids: selectedClusterIds, \.\.\.profileFields \} = profile;/);
    assert.doesNotMatch(saveFn, /\.\.\.profile,/);
    assert.match(saveFn, /if \(loadedClusterIds && !sameIdSet\(loadedClusterIds, selectedClusterIds\)\)/);
  });
});
