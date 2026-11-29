/**
 * Plan 78 (Andre 2026-11-28): Report a Deal is its own sheet (ReportDealSheet), not a box on the general
 * Post. Deals → "+ Report a Deal" sits under the deal text and opens it. The clip upload is unchanged:
 * the sheet calls postFeedAteVideo as is; feedVideoCompose.js / consumerApi.js are not touched, and the
 * report is sent after the post (dealReportsApi). 20 s shown, 25 s max; diner-typed price/type/valid-until.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dealReportBody } from "../src/lib/dealReportBody.js";
import { checkDealPrice, clipTooLong, dayFromToday, reportTermsLine, validUntilLabel, REPORT_DEAL_MAX_SECONDS, REPORT_DEAL_SHOWN_SECONDS } from "../src/lib/reportDealForm.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");

test("Deals button sits under the deal text and opens the Report a Deal sheet; guests are told to sign in", () => {
  const btn = read("src/components/consumer/feed/ReportDealButton.jsx");
  assert.match(btn, /data-testid="feed-deals-report-deal"/);
  assert.match(btn, /openReportDeal\(\)/);
  assert.ok(btn.includes("Sign in to report a deal."));
  const swipe = read("src/components/consumer/feed/DealVideoSwipe.jsx");
  const desc = swipe.indexOf("{item.description ? <p style={styles.description}>");
  assert.ok(desc > 0 && swipe.indexOf("<ReportDealButton />", desc) > desc);
  assert.doesNotMatch(read("src/pages/consumer/feed/FeedDealsPage.jsx"), /ReportDealButton|reportButton/);
  const shell = read("src/pages/consumer/feed/FeedShellPage.jsx");
  assert.match(shell, /addEventListener\(OPEN_REPORT_DEAL_EVENT/);
  assert.match(shell, /<ReportDealSheet open/);
});

test("the general Post has no Report a Deal box; upload files untouched", () => {
  for (const f of ["src/components/consumer/feed/QuickPostSheet.jsx", "src/components/consumer/feed/FeedVideoComposeOverlay.jsx"]) {
    assert.doesNotMatch(read(f), /reportDeal|ReportDeal|sendDealReport/, f);
  }
  for (const f of ["src/lib/feedVideoCompose.js", "src/lib/consumerApi.js"]) assert.doesNotMatch(read(f), /deal-reports|dealReport/i, f);
  const sheet = read("src/components/consumer/feed/ReportDealSheet.jsx");
  assert.ok(sheet.indexOf("await sendDealReport(") > sheet.indexOf("await postFeedAteVideo("), "the report goes after the post");
});

test("listed = ids, unlisted = typed names; typed price, type, valid-until ride along", () => {
  assert.deepEqual(
    dealReportBody({ clipId: 5, place: { restaurant_id: 12, restaurant_name: "Fixins" }, food: { kind: "dish", dish: { menu_item_id: 55 }, label: "Pasta" }, description: " $9 " }),
    { clip_id: 5, restaurant_id: 12, menu_item_id: 55, description: "$9" }
  );
  assert.deepEqual(
    dealReportBody({ clipId: 6, place: { restaurant_id: null, restaurant_name: "Taco Stand", typed_name: "Taco Stand" }, food: { kind: "typed", name: "Al pastor", label: "Al pastor" } }),
    { clip_id: 6, place_name: "Taco Stand", dish_name: "Al pastor" }
  );
  assert.deepEqual(
    dealReportBody({ clipId: 7, place: { restaurant_id: 12 }, priceCents: 999, dealType: "bogo", endsOn: "2026-12-05" }),
    { clip_id: 7, restaurant_id: 12, reported_price_cents: 999, deal_type: "bogo", ends_on: "2026-12-05" }
  );
});

test("20 seconds shown, 25 seconds max; price, dates and the terms line", () => {
  assert.equal(REPORT_DEAL_SHOWN_SECONDS, 20);
  assert.equal(REPORT_DEAL_MAX_SECONDS, 25);
  assert.equal(clipTooLong(25), false);
  assert.equal(clipTooLong(26), true);
  assert.equal(clipTooLong(null), false);
  assert.deepEqual(checkDealPrice(""), { priceCents: null, error: null });
  assert.deepEqual(checkDealPrice("$9.99"), { priceCents: 999, error: null });
  assert.equal(checkDealPrice("nine").error, "Type the deal price, like 9.99.");
  assert.equal(dayFromToday(1, new Date(2026, 11, 31)), "2027-01-01");
  assert.equal(validUntilLabel(null), "Not sure");
  assert.equal(validUntilLabel(1), "Tomorrow");
  assert.equal(reportTermsLine({ reported_price_cents: 999, deal_type_label: "BOGO", ends_on: "2026-12-05" }), "$9.99 · BOGO · Until Dec 5");
  assert.equal(reportTermsLine({}), "");
});
