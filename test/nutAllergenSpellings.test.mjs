// Nut free on a menu hides a listed nut however it is written.
import { describe, expect, it } from "vitest";
import { itemConflictsAllergenPreferences } from "../src/lib/menuClientPreferenceFilter.js";

const NUT_FREE = new Set(["peanuts", "tree_nuts"]);
const dish = (word) => ({ name: "House Dish", chips: { nutrition_chip: { source: "chain_official", allergens: [word] } } });

describe("nut spellings", () => {
  it("hides every spelling", () => {
    for (const word of ["peanut", "Peanuts", "groundnut", "tree nut", "tree_nut", "tree-nut", "Tree Nuts", "almond", "cashews", "pine_nuts", "nuts"]) {
      expect(itemConflictsAllergenPreferences(dish(word), NUT_FREE), word).toBe(true);
    }
  });
  it("leaves other allergens alone", () => {
    expect(itemConflictsAllergenPreferences(dish("coconut"), NUT_FREE)).toBe(false);
  });
  it("keeps peanut and tree nut choices apart for a named nut", () => {
    expect(itemConflictsAllergenPreferences({ name: "Pecan Pie" }, new Set(["peanuts"]))).toBe(false);
    expect(itemConflictsAllergenPreferences({ name: "Peanut Noodles" }, new Set(["tree_nuts"]))).toBe(false);
  });
});
