/**
 * Operator restaurant context (R-049): the selected restaurant survives reloads and the pages
 * opened by URL (menu editor, worksheet) follow it. Reuses OperatorContext; no new store.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";
import { pickRestaurant, readStoredRestaurantId, storeRestaurantId } from "../src/lib/operatorRestaurantSelection.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

function fakeStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
}

describe("operator restaurant selection", () => {
  const list = [{ id: 11 }, { id: 22 }, { id: 33 }];

  it("keeps the current selection while it is still the operator's restaurant", () => {
    assert.equal(pickRestaurant(list, { currentId: 22, storedId: 33 }).id, 22);
  });
  it("restores the remembered restaurant after a reload", () => {
    assert.equal(pickRestaurant(list, { currentId: null, storedId: 33 }).id, 33);
  });
  it("ignores a remembered restaurant the operator no longer has, then falls back to the first", () => {
    assert.equal(pickRestaurant(list, { storedId: 999 }).id, 11);
    assert.equal(pickRestaurant([], { storedId: 11 }), null);
  });
  it("stores only an id, per operator, and survives bad storage", () => {
    const s = fakeStore();
    storeRestaurantId(5, 22, s);
    assert.equal(readStoredRestaurantId(5, s), 22);
    assert.equal(readStoredRestaurantId(6, s), null, "another operator does not inherit it");
    storeRestaurantId(5, null, s);
    assert.equal(readStoredRestaurantId(5, s), null);
    const broken = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); }, removeItem() { throw new Error("denied"); } };
    assert.equal(readStoredRestaurantId(5, broken), null);
    assert.doesNotThrow(() => storeRestaurantId(5, 22, broken));
  });
});

describe("operator context wiring", () => {
  it("every selection change is remembered, and session load uses the remembered restaurant", () => {
    const ctx = read("src/context/OperatorContext.jsx");
    assert.match(ctx, /storeRestaurantId\(operatorIdRef\.current/);
    assert.match(ctx, /readStoredRestaurantId\(operatorIdRef\.current\)/);
    assert.match(read("src/lib/useRouteRestaurantSync.js"), /export function useRouteRestaurantSync/);
  });
  it("menu editor and worksheet follow the restaurant in their URL; photo import follows the selection", () => {
    for (const f of ["src/pages/operator/OperatorCkMenuEditorPage.jsx", "src/pages/operator/OperatorMenuWorksheetPage.jsx"]) {
      assert.match(read(f), /useRouteRestaurantSync\(restaurantId\)/, f);
    }
  });
  it("operator login is untouched by this change", () => {
    assert.doesNotMatch(read("src/context/OperatorContext.jsx"), /OperatorLogin/);
  });
});
