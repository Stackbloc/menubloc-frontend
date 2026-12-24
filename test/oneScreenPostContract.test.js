/**
 * Post = a quick post, not a form (Andre 2026-10-30), same as the app's Post tab: logo, an optional
 * "What's your clip about?", Record or Upload media first; then the clip, one "What are you eating?" caption (typed text counts, ✓ when enough,
 * chips suggest), 📍 Restaurant · 🏠 Home chips, ⭐ Recommend once a restaurant is set, Post.
 * No warning banners. Quick Invite is on My Profile.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const sheet = read("src/components/consumer/feed/QuickPostSheet.jsx");

test("quick post: clip first, caption, chips; no form rows or warning banners", () => {
  assert.match(sheet, /Upload media/);
  // "Cooking @home / No restaurant" is back as a checkbox (Andre 2026-11-14 mockup, 6bbdf904).
  assert.match(sheet, /Cooking @home \/ No restaurant/);
  assert.doesNotMatch(sheet, /Choose a clip|How is it|Happy hour|I made this|quick-post-invite|quick-post-missing|Add a clip first|Restaurant \(optional\)/);
  // Capture Your Clip → Tag Your Clip (Andre 2026-11-14 redesign; matched to the app 2026-12-10).
  for (const id of ["quick-post-upload", "quick-post-food", "quick-post-food-check", "quick-post-where", "quick-post-at-home", "quick-post-tag-recommend", "quick-post-submit", "quick-post-tip", "quick-post-logo", "quick-post-close"]) {
    assert.match(sheet, new RegExp(`data-testid="${id}"`), id);
  }
  assert.match(sheet, /file \? "Tag Your Clip" : "Capture Your Clip"/);
  assert.match(sheet, /Record up to \{RECORD_SECONDS\} seconds\./);
  assert.match(sheet, /Close-ups in good light look best\./);
  // What you typed is always the first chip, set apart (Andre 2026-10-30: "lobster").
  assert.match(sheet, /key: "typed",[\s\S]{0,160}typed: true,\s*testId: "quick-post-food-typed"/);
  assert.match(sheet, /chipTyped: \{ color: C\.ink/);
  // Typing on a phone: small clip, sheet at the top, so the keyboard can't cover the box.
  assert.match(sheet, /const typing = foodFocused \|\| placeFocused/);
  // Cancel throws the draft away (Andre 2026-10-30), on the button, Escape and a tap outside.
  assert.match(sheet, /function cancel\(\) \{[\s\S]*?setFile\(null\);[\s\S]*?onClose\?\.\(\);/);
  assert.equal((sheet.match(/\bcancel\(\);|onClick=\{cancel\}/g) || []).length, 3);
  assert.match(sheet, /🏠 Home/);
  assert.match(sheet, /\{busy \? `Posting…\$\{uploadPercent != null \? ` \$\{uploadPercent\}%` : ""\}` : editing \?/);
});

test("what you type counts: exact suggestion, else the typed name; Post with no food jumps to the caption", () => {
  assert.match(sheet, /return \{ kind: "typed", name: typedFood \}/);
  // A restaurant alone is enough, picked or typed (Andre 2026-11-14).
  assert.match(sheet, /const canPost = Boolean\(file\) && !busy && !saving && tagged/);
  assert.match(sheet, /const placeOnly = !food && Boolean\(postPlace\)/);
  // A restaurant clip posts with only the restaurant (Andre 2026-10-30); the item is named after it.
  assert.match(read("src/lib/feedVideoCompose.js"), /String\(restaurant\?\.restaurant_name \|\| ""\)\.trim\(\) \|\|/);
  assert.match(sheet, /isRecommend: recommended/);
});

test("food is structured: suggested food names or Use …; no type codes in the browser", () => {
  assert.match(sheet, /searchFoodTypes\(q\)/);
  // Names only: no food type codes, ids or categories leave the server or come back.
  assert.doesNotMatch(sheet, /food_type_code|food_type_id|\.category\b|\.code\b/);
  assert.match(sheet, /new, we'll add it/);
  assert.match(read("src/lib/foodTypesApi.js"), /\/public\/food-types\?/);
  assert.doesNotMatch(read("src/lib/feedVideoCompose.js"), /food_type/);
});

test("restaurant picks: one option per franchise (brand, no store location)", () => {
  assert.match(sheet, /one_per_franchise: 1/);
  assert.match(read("src/lib/foodActivityApi.js"), /one_per_franchise \}\)/);
});

test("people type the menu item: dishes from any restaurant in the city", () => {
  assert.match(sheet, /type: "dish", q, limit: 5, city: locationCity, state: locationState/);
  assert.doesNotMatch(sheet, /Where\? \(optional\)/);
});

test("Quick Invite sits on My Profile, below My Social Calendar", () => {
  const page = read("src/pages/consumer/MyMenuplyPage.jsx");
  assert.ok(page.indexOf("<SocialCalendarCard />") < page.indexOf("<QuickInviteCard />"));
  const card = read("src/pages/consumer/myMenuply/QuickInviteCard.jsx");
  assert.match(card, /Quick Invite/);
  // One link since 2026-11-13 (app parity): no seed_code, so step 2 asks What for?
  assert.match(card, /new URLSearchParams\(\{ quick_invite: "1" \}\)/);
  assert.doesNotMatch(card, /seed_code: code/);
});
