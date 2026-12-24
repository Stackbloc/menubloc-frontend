/**
 * Live Feed mobile right action rail — Connect first; no Waiter on rail.
 * Desktop keeps Share & Invite dock. Nav Connects → Waiter.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildFeedDealShareData } from "../src/lib/feedShare.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("FeedVideoActionRail: Connect first, no Waiter on rail", () => {
  const rail = read("src/components/consumer/feed/FeedVideoActionRail.jsx");
  assert.match(rail, /feed-rail-connect/);
  assert.match(rail, /feed-rail-wanna-go/);
  assert.match(rail, /feed-rail-share/); // on the rail as in the app (Andre 2026-10-29: the app wins, 354090aa)
  assert.match(rail, /feed-rail-invite/);
  // Wall and Clusters circles under Share, as the app (Andre 2026-11-22, b675e247).
  assert.match(rail, /feed-rail-clusters/);
  assert.match(rail, /feed-rail-like/);
  assert.match(rail, /feed-rail-menu/);
  // The rail draws the app's own icons (Andre 2026-11-15, adea738d).
  assert.match(rail, /<AppIcon name="wishList"/);
  assert.match(rail, /"Added"/);
  assert.doesNotMatch(rail, /"Saved"/);
  assert.doesNotMatch(rail, /feed-rail-waiter/);
  assert.doesNotMatch(rail, /WaiterFaceIcon/);
  assert.doesNotMatch(rail, /navigate\("\/waiter"\)/);
  const connectIdx = rail.indexOf("feed-rail-connect");
  const wannaIdx = rail.indexOf("feed-rail-wanna-go");
  assert.ok(connectIdx >= 0 && wannaIdx > connectIdx);
  // Rail order as the app (Andre 2026-10-29: the app wins, 354090aa).
  const order = ["feed-rail-like", "feed-rail-fav", "feed-rail-connect", "feed-rail-wanna-go", "feed-rail-invite", "feed-rail-share", "feed-rail-clusters", "feed-rail-menu\""]
    .map((id) => rail.indexOf(id));
  assert.ok(order.every((idx, i) => idx >= 0 && (i === 0 || idx > order[i - 1])));
});

test("Invite flow keeps an external Share entry point (link/text)", () => {
  const modal = read("src/components/InviteToEatModal.jsx");
  assert.match(modal, /invite-quick-share/);
  assert.match(modal, /quickShareData/);
  for (const rel of [
    "src/components/consumer/feed/DealVideoSwipe.jsx",
    "src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx",
  ]) {
    assert.match(read(rel), /quickShareData=\{/);
  }
});

test("feed home: mobile rail + desktop Share & Invite dock", () => {
  const reel = read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx");
  assert.match(reel, /useMobileActionRail/);
  assert.match(reel, /FeedVideoActionRail/);
  // Connect is not shown on the video screen (More → Connect Search instead).
  assert.match(reel, /showConnect=\{false\}/);
  assert.doesNotMatch(reel, /showRailConnect/);
  assert.match(reel, /see-whos-eating-share-wrap/);
  assert.match(reel, /feed-video-share-invite/);
  assert.match(reel, /feed-video-yellow-browser/);
  assert.match(reel, /Share & Invite/);
  assert.match(reel, /Invite to Eat/);
  assert.match(reel, /openPosterProfile/);
});

test("feed deals: mobile rail + desktop Share & Invite dock", () => {
  const swipe = read("src/components/consumer/feed/DealVideoSwipe.jsx");
  assert.match(swipe, /useMobileActionRail/);
  assert.match(swipe, /FeedVideoActionRail/);
  assert.match(swipe, /feed-deals-share-invite/);
  assert.match(swipe, /feed-deals-yellow-browser/);
  assert.match(swipe, /Share & Invite/);
  assert.match(swipe, /buildFeedDealShareData/);
});

test("Feed shell nav: Waiter + Share My QR are signed-in only; no Connects tab", () => {
  const links = read("src/lib/feedShellLinks.js");
  // Feed tabs follow the app: no Waiter or Share My QR tab (Andre 2026-10-29, 354090aa).
  assert.doesNotMatch(links, /feed-nav-waiter/);
  assert.doesNotMatch(links, /feed-nav-share-qr/);
  assert.match(links, /export function visibleFeedTabs/);
  assert.doesNotMatch(links, /feed-guest-waiter-card/);
  const nav = read("src/components/consumer/feed/FeedPrimaryNav.jsx");
  // The signed-in Today layout picks the tabs, then the same sign-in filter applies (Andre 2026-11-13).
  assert.match(nav, /visibleFeedTabs\(tabs\.left, \{ isAuthenticated \}\)/);
  const rail = read("src/components/consumer/feed/FeedDesktopRail.jsx");
  assert.match(rail, /visibleFeedTabs\(tabs\.left, \{ isAuthenticated, desktop: true \}\)/);
  const bottom = read("src/components/BottomNav.jsx");
  assert.match(bottom, /isAuthenticated \|\| !tab\.authOnly/);
  assert.doesNotMatch(links, /label: "Connects"/);
  assert.doesNotMatch(links, /feed-nav-connects/);
});

test("buildFeedDealShareData locks menuply.com", () => {
  const data = buildFeedDealShareData({
    deal_id: "d1",
    title: "2 for 1",
    restaurant_name: "Domino's",
  });
  assert.ok(data);
  assert.match(data.url, /^https:\/\/menuply\.com\/feed\/deals\?deal=/);
});

test("+Wish List on every video; saves the dish when linked, else the restaurant", () => {
  const rail = read("src/components/consumer/feed/FeedVideoActionRail.jsx");
  assert.match(rail, /label=\{wish\.added \? "Added" : WISH_LIST_LABEL\}/);
  assert.match(rail, /const WISH_LIST_LABEL = "\+Wish List";/);
  assert.doesNotMatch(rail, /"Wanna Go!"|"Wanna Eat!"/);
  assert.match(rail, /const isDishVideo = linkedMenuItemId != null;/);
  // The save lives in the shared Wish List hook (same dish-or-restaurant rule; wording Andre 2026-10-30, d0245900).
  assert.match(rail, /useWishListEntry\(\{\s*menuItemId: linkedMenuItemId,/);
  const hook = read("src/hooks/useWishListEntry.js");
  assert.match(hook, /menu_item_id: dishId,\s*intent_kind: "menu_item"/);
  assert.match(hook, /intent_kind: "restaurant"/);
  assert.match(hook, /menu_item_not_found/);
  for (const rel of [
    "src/components/consumer/feed/DealVideoSwipe.jsx",
    "src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx",
  ]) {
    assert.match(read(rel), /menuItemId=\{inviteMenuItemId\}/);
  }
});

test("Feed videos: play/pause circle + Invite/Share holds playback", () => {
  for (const rel of [
    "src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx",
    "src/components/consumer/feed/DealVideoSwipe.jsx",
  ]) {
    const src = read(rel);
    assert.match(src, /FeedVideoPlayPauseButton/);
    // Share and comments hold playback too.
    assert.match(src, /const holdPlayback = userPaused \|\| inviteOpen \|\| railShareOpen \|\|/);
    assert.match(src, /if \(holdPlayback\) \{\s*el\.pause\(\);/);
  }
  const btn = read("src/components/consumer/feed/FeedVideoPlayPauseButton.jsx");
  // "clips", not "videos", in visible text and labels (Andre 2026-10-19, 993de74d).
  assert.match(btn, /aria-label=\{paused \? "Play clip" : pauseTitle \|\| "Pause clip"\}/);
});

test("Menu Browser mini player has the same play/pause toggle as the full feed", () => {
  for (const rel of [
    "src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx",
    "src/components/consumer/feed/DealVideoSwipe.jsx",
  ]) {
    const src = read(rel);
    // One shared userPaused state drives both the full-screen circle and the mini-player circle.
    const toggles = src.match(/onToggle=\{\(\) => setUserPaused\(\(prev\) => !prev\)\}/g) || [];
    assert.equal(toggles.length, 2, rel);
  }
});

test("Clip captions: restaurant name opens the profile, dish opens the menu (Andre 2026-10-21)", () => {
  const cap = read("src/components/consumer/feed/FeedPlaceCaption.jsx");
  assert.match(cap, /onOpenMenu = null/);
  // Only dish links hand off to the Menu Browser: the main dish + the extra dish tags
  // (owner/operator clips feature up to 3 dishes, Andre 2026-11-04).
  assert.equal((cap.match(/if \(onOpenMenu\) \{\s*e\.preventDefault\(\);\s*onOpenMenu\(e\);/g) || []).length, 2);
  assert.match(cap, /data-testid="feed-video-extra-dish"/);
  const restaurantLink = cap.slice(cap.indexOf('data-testid="feed-video-restaurant-caption"'), cap.indexOf("</Link>"));
  assert.doesNotMatch(restaurantLink, /onOpenMenu/);
  assert.match(read("src/pages/consumer/myMenuply/SeeWhosEatingFullscreen.jsx"), /onOpenMenu=\{restaurantRef\?\.restaurant_id \? openMenuBrowser : null\}/);
  assert.doesNotMatch(read("src/components/consumer/feed/DealVideoSwipe.jsx"), /data-testid="feed-deals-restaurant"[\s\S]{0,300}openMenuBrowser\(e\)/);
});
