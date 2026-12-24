/**
 * R-049 Connects Live page: administrative, read-only, aggregate. It must not offer actions or identify diners.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

describe("Connects Live page", () => {
  const page = read("src/pages/owner/diners/OwnerConnectsLive.jsx");
  it("reads only the aggregate owner endpoints and has no write calls", () => {
    assert.match(page, /getOwnerConnectsLive/);
    assert.doesNotMatch(page, /\b(post|put|patch|del|delete)\w*\(/i);
    assert.doesNotMatch(page, /dinerProfilePath|\/owner\/diners\/\$\{|avatar|email|display_name/);
  });
  it("supports the requested windows, mealtimes and clusters", () => {
    for (const w of ["today", "tomorrow", "next7", "history"]) assert.match(page, new RegExp(`"${w}"`));
    for (const m of ["breakfast", "lunch", "dinner", "late"]) assert.match(page, new RegExp(`"${m}"`));
    assert.match(page, /connects-cluster/);
  });
  it("is routed, in the owner nav and in the R-026 scope registry", () => {
    assert.match(read("src/App.jsx"), /path="\/owner\/connects-live"[^\n]*<OwnerRoute><OwnerConnectsLive \/>/);
    assert.match(read("src/pages/owner/OwnerLayout.jsx"), /to: "\/owner\/connects-live"/);
    assert.match(read("src/lib/ownerScopeRegistry.js"), /"\/owner\/connects-live", "global"/);
  });
  it("keeps presence, live vibes and participation as separate sections; vibes are counted, not diners", () => {
    for (const t of ["Who is up for a meal", "Vibe counts by day", "Vibes on right now", "Plans", "Invitation outcomes"]) assert.match(page, new RegExp(t));
    assert.match(page, /Online now with a live vibe/);
    for (const t of ["Diner activity", "Diners online now", "Diners who visited Connects"]) assert.match(page, new RegExp(t));
    assert.match(page, /up_for_meal\.live_now/);
    assert.match(page, /Most vibes at once/);
    assert.doesNotMatch(page, /data\.availability|Available for/, "the saved-preference headcount is gone");
    assert.doesNotMatch(page, /data\.vibes\.active/);
  });
  it("calls the server routes that exist", () => {
    assert.match(read("src/lib/ownerApi.js"), /diners\/connects-live/);
    assert.match(read("src/lib/ownerApi.js"), /diners\/connects-sessions/);
  });
});
