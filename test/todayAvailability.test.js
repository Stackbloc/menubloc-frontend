// Today dynamic availability: closed places leave the list and the page asks again.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const page = fs.readFileSync(new URL("../src/pages/consumer/feed/FeedTodayPage.jsx", import.meta.url), "utf8");
const lib = fs.readFileSync(new URL("../src/lib/todayHome.js", import.meta.url), "utf8");

test("web Today hides closed places and reloads at refresh_at", () => {
  assert.match(lib, /closesAt: text\(r\.closes_at\)/);
  assert.match(lib, /refreshAt: text\(body\.refresh_at\)/);
  assert.match(page, /filter\(\(p\) => stillOpen\(p, now\)\)/);
  assert.match(page, /data\?\.refreshAt/);
});
