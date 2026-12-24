/** Menu ⓘ box wording (Andre 2026-10-31) and the report email that names the menu. Same as the app. */

import test from "node:test";
import assert from "node:assert/strict";
import { menuClaimInfo, menuReportMailto, isClaimedProfile } from "../src/lib/menuTrust.js";

// Copy by claim status, green/red ring (Andre 2026-11-15, b32c518f): replaces the single trust sentence.
test("menu claim info + report email", () => {
  const claimed = menuClaimInfo({ claimed: true, reviewedAt: "2026-10-12T19:00:00Z" });
  assert.equal(claimed.headline, "Claimed by the restaurant");
  assert.ok(claimed.detail.includes("October 12, 2026"));
  const unclaimed = menuClaimInfo({ claimed: false, reviewedAt: null });
  assert.equal(unclaimed.headline, "Not claimed by the restaurant");
  assert.equal(unclaimed.prices, null);
  assert.equal(menuClaimInfo({ claimed: null }).headline, null);

  assert.equal(isClaimedProfile({ claim_status: "claimed" }), true);
  assert.equal(isClaimedProfile({ claim_status: "unclaimed" }), false);
  assert.equal(isClaimedProfile({ claim_status: "claim_pending" }), false);

  const url = menuReportMailto({
    restaurantId: 10272,
    name: "Chick-fil-A",
    city: "Los Angeles",
    state: "CA",
    menuUrl: "https://menuply.com/restaurants/california/los-angeles/chick-fil-a-usc/menu",
    reviewedAt: null,
  });
  assert.ok(url.startsWith("mailto:menus@menuply.com?subject="));
  const text = decodeURIComponent(url);
  assert.ok(text.includes("subject=Menu report: Chick-fil-A, Los Angeles, CA (#10272)"));
  assert.ok(text.includes("Menu: https://menuply.com/restaurants/california/los-angeles/chick-fil-a-usc/menu"));
  assert.ok(text.includes("What's wrong:"));
});
