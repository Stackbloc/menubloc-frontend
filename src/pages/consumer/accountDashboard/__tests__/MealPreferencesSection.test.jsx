/* @vitest-environment jsdom */
/** Mealtime Preferences (R-020): approved design; shows only operational sections; changes are held until Save. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { setNumber, toPayload, toggleChoice } from "../mealPreferencesModel.js";

const empty = () => ({ cuisine: [], category: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false });
const meals = [{ key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "dinner", label: "Dinner" }, { key: "late", label: "Late night" }];
const mockGet = vi.fn(async () => ({
  ok: true,
  preferences: { breakfast: empty(), lunch: empty(), dinner: empty(), late: empty() },
  options: {
    meals,
    cuisines: [{ key: "asian", label: "Asian" }, { key: "other", label: "Other" }],
    restaurant_types: [{ key: "fast_food", label: "Fast food" }, { key: "cafe", label: "Coffee / Café" }],
    diets: [{ key: "vegan", label: "Vegan" }],
    nutrition: [{ key: "keto", label: "Keto" }],
    budget: { min: 1, max: 500 },
    distance: { min: 0.5, max: 100 },
    operational: { cuisine: true, diet: true, nutrition: false, budget: true, distance: true, restaurant_type: true, beverages_only: false, meal_style: false },
  },
}));
const mockPut = vi.fn(async (prefs) => ({ ok: true, preferences: prefs }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getMealPreferences: (...a) => mockGet(...a),
  updateMealPreferences: (...a) => mockPut(...a),
}));

import MealPreferencesSection from "../MealPreferencesSection.jsx";

afterEach(() => {
  cleanup();
  mockPut.mockClear();
});

describe("model", () => {
  it("All row clears; restaurant type is one choice; numbers are optional", () => {
    let m = toggleChoice(empty(), "cuisine", "asian");
    m = toggleChoice(m, "cuisine", "other");
    expect(m.cuisine).toEqual(["asian", "other"]);
    expect(toggleChoice(m, "cuisine", null).cuisine).toEqual([]);
    expect(toggleChoice(toggleChoice(empty(), "restaurant_type", "fast_food"), "restaurant_type", "cafe").restaurant_type).toEqual(["cafe"]);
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

describe("MealPreferencesSection", () => {
  it("shows working sections only, holds taps until Save, then saves once", async () => {
    render(<MealPreferencesSection />);
    await waitFor(() => expect(screen.getByText("Not set")).toBeTruthy());
    fireEvent.click(screen.getByText("Edit"));
    expect(screen.getByText("Cuisines")).toBeTruthy();
    expect(screen.getByText(/Advanced Preferences/)).toBeTruthy();
    expect(screen.queryByText("Nutrition")).toBeNull(); // not operational yet
    expect(screen.queryByText("Meal Style")).toBeNull();
    expect(screen.queryByText("Beverages Only")).toBeNull();
    expect(screen.queryByText("Food categories")).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Asian, Lunch" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Fast food, Dinner" }));
    fireEvent.change(screen.getByLabelText("Max. distance, Lunch"), { target: { value: "2" } });
    expect(mockPut).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox", { name: "All cuisines, Lunch" }).getAttribute("aria-checked")).toBe("false");
    fireEvent.click(screen.getByText("Save"));
    await waitFor(() => expect(mockPut).toHaveBeenCalledTimes(1));
    const sent = mockPut.mock.calls[0][0];
    expect(sent.lunch.cuisine).toEqual(["asian"]);
    expect(sent.lunch.distance).toBe(2);
    expect(sent.dinner.restaurant_type).toEqual(["fast_food"]);
    expect(sent.breakfast.cuisine).toEqual([]);
    await waitFor(() => expect(screen.getByText("Saved")).toBeTruthy());
  });
});
