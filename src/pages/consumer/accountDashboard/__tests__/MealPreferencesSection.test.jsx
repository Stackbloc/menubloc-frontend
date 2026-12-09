/* @vitest-environment jsdom */
/** Mealtime Preferences (R-020): grid loads from the server, saves every tap, Clear empties every meal. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const empty = () => ({ cuisine: [], category: [], diet: [], nutrition: [], beverages_only: false });
const mockGet = vi.fn(async () => ({
  ok: true,
  preferences: { breakfast: empty(), lunch: empty(), dinner: empty(), late: empty() },
  options: {
    meals: [{ key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "dinner", label: "Dinner" }, { key: "late", label: "Late night" }],
    cuisines: [{ key: "chinese", label: "Chinese" }],
    categories: [{ key: "200000", label: "Burgers" }],
    diets: [{ key: "vegan", label: "Vegan" }],
    nutrition: [{ key: "low_sugar", label: "Low sugar" }],
    nutrition_active: false,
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

describe("MealPreferencesSection", () => {
  it("shows a column per meal, saves a tap for that meal only, and clears", async () => {
    render(<MealPreferencesSection />);
    await waitFor(() => expect(screen.getByText("Not set")).toBeTruthy());
    fireEvent.click(screen.getByText("Edit"));
    for (const h of ["Breakfast", "Lunch", "Dinner", "Late night"]) expect(screen.getByRole("columnheader", { name: h })).toBeTruthy();
    // Andre 2026-12-09: categories, Beverages only and (while nutrition checks are off) nutrition are hidden.
    expect(screen.getByRole("checkbox", { name: "Vegan for Dinner" })).toBeTruthy();
    expect(screen.queryByText("Burgers")).toBeNull();
    expect(screen.queryByText("Low sugar")).toBeNull();
    expect(screen.queryByText("Beverages only")).toBeNull();

    fireEvent.click(screen.getByRole("checkbox", { name: "Chinese for Lunch" }));
    await waitFor(() => expect(mockPut).toHaveBeenCalledTimes(1));
    const sent = mockPut.mock.calls[0][0];
    expect(sent.lunch.cuisine).toEqual(["chinese"]);
    expect(sent.breakfast.cuisine).toEqual([]);
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Chinese for Lunch" }).getAttribute("aria-checked")).toBe("true"));

    fireEvent.click(screen.getByRole("checkbox", { name: "Vegan for Breakfast" }));
    await waitFor(() => expect(mockPut).toHaveBeenCalledTimes(2));
    expect(mockPut.mock.calls[1][0].breakfast.diet).toEqual(["vegan"]);
    expect(mockPut.mock.calls[1][0].lunch.cuisine).toEqual(["chinese"]);

    fireEvent.click(screen.getByText("Clear preferences"));
    await waitFor(() => expect(mockPut).toHaveBeenCalledTimes(3));
    const cleared = mockPut.mock.calls[2][0];
    for (const m of ["breakfast", "lunch", "dinner", "late"]) expect(cleared[m]).toEqual(empty());
  });
});
