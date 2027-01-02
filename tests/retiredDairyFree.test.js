// Dairy free was removed as a selectable filter (Andre 2027-01-02). Saved or linked choices must not filter again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FILTER_KEYS, parseFiltersFromUrl, filtersToUrlParams } from "../src/lib/filterUtils.js";
import { buildDietaryQueryParams } from "../src/lib/dietaryParams.js";
import { buildEnabledAllergenKeys, buildDietPrefsFromProfile } from "../src/lib/menuClientPreferenceFilter.js";
import { loadDietPrefs } from "../src/hooks/useDietPreferences.js";

const read = (p) => fs.readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("old links and saved choices no longer switch Dairy free on; other filters stay", () => {
  const params = new URLSearchParams("dairy_free=1&vegetarian=1");
  assert.ok(!FILTER_KEYS.includes("dairy_free"));
  assert.equal(parseFiltersFromUrl(params).dairy_free, undefined);
  assert.equal(filtersToUrlParams(parseFiltersFromUrl(params), params).toString(), "vegetarian=1");
  assert.equal("dairy_free" in buildDietaryQueryParams({ dairy_free: true }), false);
  assert.equal(buildDietPrefsFromProfile([{ preference_key: "dairy_free", is_enabled: true }], true).dairy_free, undefined);
  const saved = [{ allergen_key: "dairy", is_enabled: true }, { allergen_key: "peanuts", is_enabled: true }];
  assert.deepEqual([...buildEnabledAllergenKeys(saved, true)], ["peanuts"]);
  globalThis.window = { localStorage: { getItem: () => '{"dairy_free":true,"vegan":true}' } };
  try {
    const prefs = loadDietPrefs();
    assert.equal(prefs.dairy_free, undefined);
    assert.equal(prefs.vegan, true);
  } finally {
    delete globalThis.window;
  }
});

test("no settings or browse screen offers Dairy free or a dairy keep-out", () => {
  for (const file of [
    "src/components/grubbid/DiscoveryDrawer.jsx",
    "src/pages/GrubbidDiscovery.jsx",
    "src/pages/consumer/myMenuply/AppProfileCards.jsx",
    "src/pages/consumer/accountDashboard/accountDashboardOptions.js",
    "src/pages/consumer/AccountWelcome.jsx",
  ]) {
    assert.doesNotMatch(read(file), /dairy_free|id: "dairy"|key: "dairy"|\["dairy", /, file);
  }
});
