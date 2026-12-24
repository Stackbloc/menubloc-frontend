/**
 * Past My Events must not stay inviteable (Lincoln inauguration class).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

test("diner social event past invite contract", () => {
  const detail = read("src/pages/consumer/DinerSocialEventDetailPage.jsx");
  assert.match(detail, /is_past/);
  assert.match(detail, /event-ended-notice/);
  assert.match(detail, /This event has already ended/);
  assert.match(detail, /timeZone: "UTC"/);
  assert.match(detail, /isPast \? \(/);

  const hub = read("src/pages/consumer/MyMenuplyPage.jsx");
  // Past events leave the list (2026-09-17); any past card still shows Ended.
  assert.match(hub, /isCurrentScheduledEvent\(ev\)/);
  assert.match(hub, /ended=\{Boolean\(ev\.is_past\)\}/);
  assert.match(read("src/pages/consumer/myMenuply/myMenuplyPresentation.js"), /ev\.is_past === true\) return false/);
  assert.match(hub, /timeZone: "UTC"/);

  const join = read("src/pages/SocialEventJoinPage.jsx");
  assert.match(join, /is_past/);
  assert.match(join, /already ended/);
  assert.match(join, /social-event-ended/);
});
