/**
 * Feed Menu Browser PiP — trail + side-arrow video advance + menu sync (no Full Feed banner).
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildBrowseMenuTrail,
  clampBrowseTrailIndex,
  normalizeBrowseTrailRef,
} from "../src/lib/feedMenuBrowserTrail.js";
import { restaurantRefFromFeedItem } from "../src/lib/feedMenuLibrary.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("buildBrowseMenuTrail unique restaurants from open clip through current", () => {
  const items = [
    { restaurant_id: "1", restaurant_name: "A", restaurant_slug: "a" },
    { restaurant_id: "2", restaurant_name: "B", restaurant_slug: "b" },
    { restaurant_id: "1", restaurant_name: "A again", restaurant_slug: "a" },
    { restaurant_id: "3", restaurant_name: "C", restaurant_slug: "c" },
  ];
  const trail = buildBrowseMenuTrail(items, 0, 3, restaurantRefFromFeedItem);
  assert.equal(trail.length, 3);
  assert.deepEqual(
    trail.map((r) => r.restaurant_id),
    ["1", "2", "3"]
  );
});

test("clampBrowseTrailIndex and normalizeBrowseTrailRef", () => {
  assert.equal(clampBrowseTrailIndex(9, 3), 2);
  assert.equal(clampBrowseTrailIndex(-1, 3), 0);
  assert.equal(normalizeBrowseTrailRef(null), null);
  assert.equal(normalizeBrowseTrailRef({ restaurant_id: "9" }).restaurant_id, "9");
});

test("Menu Browser overlay: trail swipe, close to Feed, highlight wiring — no Full Feed banner", () => {
  const overlay = read("src/components/consumer/feed/FeedMenuBrowserPipOverlay.jsx");
  assert.match(overlay, /feed-menu-browser-pip/);
  assert.match(overlay, /Return to Feed/);
  assert.match(overlay, /onTrailPrev/);
  assert.match(overlay, /onTrailNext/);
  assert.match(overlay, /feed-menu-browser-trail-next/);
  assert.match(overlay, /highlightMenuItemId/);
  assert.doesNotMatch(overlay, /Full Feed/);
  assert.doesNotMatch(overlay, /feed-menu-browser-switch/);
  assert.doesNotMatch(overlay, /Browse this menu/);
});

test("Feed reel: browseSession trail + PiP side arrows + mute + menu sync on advance", () => {
  const reel = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.match(reel, /browseSession/);
  assert.match(reel, /buildBrowseMenuTrail/);
  assert.match(reel, /onBrowseTrailNext/);
  assert.match(reel, /feed-menu-browser-pip-next-video/);
  assert.match(reel, /pipSideArrows/);
  assert.match(reel, /pipMuteBtn/);
  assert.match(reel, /see-whos-eating-pip-sound-toggle/);
  assert.match(reel, /highlightMenuItemId/);
  assert.match(reel, /menu syncs to playing restaurant/);
  assert.doesNotMatch(reel, /feed-menu-browser-pip-full-feed/);
  assert.doesNotMatch(reel, /Full Feed/);
  assert.match(reel, /Keep browseSession locked|Do not clear browseSession/);
  assert.doesNotMatch(reel, /navigate\(menuPath\)/);
});

test("CatalogMenuRenderer wires useMenuItemHighlight for Feed PiP dish frame", () => {
  const catalog = read("src/components/menuCatalog/CatalogMenuRenderer.jsx");
  assert.match(catalog, /useMenuItemHighlight/);
  assert.match(catalog, /highlightMenuItemId/);
});

test("Menu Browser lives on video rail/dock — not primary Feed nav tab", () => {
  const links = read("src/lib/feedShellLinks.js");
  assert.doesNotMatch(links, /label: "Menu Browser"/);
  assert.doesNotMatch(links, /openFeedMenuBrowser/);
  // No Share My QR tab: the app's tabs win (Andre 2026-10-29, 354090aa).
  assert.doesNotMatch(links, /label: "Share My QR"/);
  const rail = read("src/components/consumer/feed/FeedVideoActionRail.jsx");
  assert.match(rail, /label="Menu"/);
  assert.doesNotMatch(rail, /My Menu Stack/);
});

test("Feed Menu Browser open helper still used by reel + deals PiP", () => {
  const navHelper = read("src/lib/feedMenuBrowserNav.js");
  assert.match(navHelper, /OPEN_FEED_MENU_BROWSER_EVENT/);
  assert.match(navHelper, /requestOpenFeedMenuBrowser/);
  const reel = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.match(reel, /OPEN_FEED_MENU_BROWSER_EVENT/);
  const deals = read("src/components/consumer/feed/DealVideoSwipe.jsx");
  assert.match(deals, /OPEN_FEED_MENU_BROWSER_EVENT/);
});

test("Deal reel mirrors PiP side arrows + mute + menu sync", () => {
  const swipe = read("src/components/consumer/feed/DealVideoSwipe.jsx");
  assert.match(swipe, /browseSession/);
  assert.match(swipe, /buildBrowseMenuTrail/);
  assert.match(swipe, /feed-deals-pip-next-video/);
  assert.match(swipe, /pipSideArrows/);
  assert.match(swipe, /pipMuteBtn/);
  assert.match(swipe, /highlightMenuItemId/);
  assert.doesNotMatch(swipe, /feed-deals-pip-full-feed/);
  assert.doesNotMatch(swipe, /Full Feed/);
  assert.match(swipe, /Keep browseSession locked/);
  assert.doesNotMatch(swipe, /navigate\(menuPath\)/);
});

// Order straight from the menu (2026-10-12, f7066eec; "Order here" chip approved by Andre, audit 2026-10-23):
// no header Order icon; tapping a dish orders it, and only where online ordering is available.
test("Feed Menu Browser orders by tapping a dish; the header has no Order icon", () => {
  const pip = fs.readFileSync(path.join(root, "src/components/consumer/feed/FeedMenuBrowserPipOverlay.jsx"), "utf8");
  assert.doesNotMatch(pip, /showHeaderOrderAction/);
  const renderer = fs.readFileSync(path.join(root, "src/components/menuCatalog/CatalogMenuRenderer.jsx"), "utf8");
  assert.doesNotMatch(renderer, /headerOrderAction/);
  assert.match(renderer, /MenuRowActionsContext\.Provider value=\{menuBrowserRowActions\}/);
  assert.match(renderer, /isOnlineOrderingAvailable\(data\)/);
  const rail = fs.readFileSync(path.join(root, "src/components/menu-templates/MenuHeaderIconRail.jsx"), "utf8");
  assert.match(rail, /\{trailingAction\}/);
});

test("From the video pins up to three dishes (feed menu_items / deal eligible_items)", () => {
  const renderer = fs.readFileSync(path.join(root, "src/components/menuCatalog/CatalogMenuRenderer.jsx"), "utf8");
  assert.match(renderer, /findPinnedMenuItems\(displaySections, subjects, 3\)/);
  assert.match(renderer, /data-testid="menu-browser-pinned-dish"/);
  const deals = fs.readFileSync(path.join(root, "src/lib/feedDealVideos.js"), "utf8");
  assert.match(deals, /menu_items: \(Array\.isArray\(deal\.eligible_items\)/);
  for (const rel of ["src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx", "src/components/consumer/feed/DealVideoSwipe.jsx"]) {
    assert.match(fs.readFileSync(path.join(root, rel), "utf8"), /item\.menu_items\.slice\(0, 3\)/);
  }
  const owner = fs.readFileSync(path.join(root, "src/pages/owner/OwnerVideoCuration.jsx"), "utf8");
  assert.match(owner, /title="Also features these dishes"/);
  assert.match(owner, /body\.applies_to_menu_item_ids = /);
});
