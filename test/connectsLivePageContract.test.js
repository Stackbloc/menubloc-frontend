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
  it("keeps presence, availability, Vibes and participation as separate sections", () => {
    for (const t of ["Who is up for a meal", "Vibes on right now", "Plans", "Invitation outcomes"]) assert.match(page, new RegExp(t));
    assert.match(page, /Online now and available/);
  });
  it("calls the server routes that exist", () => {
    assert.match(read("src/lib/ownerApi.js"), /diners\/connects-live/);
    assert.match(read("src/lib/ownerApi.js"), /diners\/connects-sessions/);
  });
});
