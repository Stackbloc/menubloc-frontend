/* @vitest-environment jsdom */
/** Mealtime Preferences (R-020): approved design; shows only operational sections; changes are held until Save. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setNumber, toPayload, toggleChoice } from "../mealPreferencesModel.js";

const empty = () => ({ cuisine: [], category: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false, beverage_types: [], fav_dishes: true, fav_places: true });
const meals = [{ key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "dinner", label: "Dinner" }, { key: "late", label: "Late night" }];
describe("model", () => {
  it("All row clears; restaurant types combine; numbers are optional", () => {
    let m = toggleChoice(empty(), "cuisine", "asian");
    m = toggleChoice(m, "cuisine", "other");
    expect(m.cuisine).toEqual(["asian", "other"]);
    expect(toggleChoice(m, "cuisine", null).cuisine).toEqual([]);
    expect(toggleChoice(toggleChoice(empty(), "restaurant_type", "fast_food"), "restaurant_type", "cafe").restaurant_type).toEqual(["fast_food", "cafe"]);
    expect(toggleChoice(toggleChoice(empty(), "beverage_types", "coffee"), "beverage_types", "boba").beverage_types).toEqual(["coffee", "boba"]);
    expect(setNumber(empty(), "budget", "12.5").budget).toBe(12.5);
    expect(setNumber(empty(), "budget", "").budget).toBeNull();
    expect(setNumber(empty(), "distance", "-3").distance).toBeNull();
  });
  it("payload clears food categories and sends every meal", () => {
    const p = toPayload({ lunch: { ...empty(), category: ["200000"], cuisine: ["asian"] } }, meals);
    expect(Object.keys(p)).toEqual(["breakfast", "lunch", "dinner", "late"]);
    expect(p.lunch.category).toEqual([]);
    expect(p.lunch.cuisine).toEqual(["asian"]);
  });
});

