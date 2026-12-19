/* @vitest-environment jsdom */
// 2026-12-18: the server offered Primary Protein and this screen dropped it on save. Whatever a matrix row stores must round-trip.
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { applyChoice, resetAll } from "../customizeMatrixModel.js";
import { toPayload } from "../mealPreferencesModel.js";

const meals = [{ key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "dinner", label: "Dinner" }, { key: "late", label: "Late night" }];
const row = (stored) => ({ key: stored, label: stored, control: "multi", operational: true, stored, options: [{ key: "chicken", label: "Chicken" }, { key: "tofu", label: "Tofu" }, { key: "beef", label: "Beef" }] });
const PROTEIN = row("primary_protein");
// Server shape (mealPrefs.loadAll), plus a row this screen has never heard of.
const meal = (over = {}) => ({ cuisine: [], category: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false, beverage_types: [], fav_dishes: true, fav_places: true, primary_protein: [], ...over });
const stored = { breakfast: meal({ cuisine: ["italian"], budget: 20, fav_dishes: false }), lunch: meal({ primary_protein: ["beef"], future_row: ["x"] }), dinner: meal({ primary_protein: ["tofu"], distance: 5, nutrition: ["low_fat"] }), late: meal() };

let server = stored;
const mockPut = vi.fn(async (prefs) => ({ ok: true, preferences: prefs }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getMealPreferences: async () => ({ ok: true, preferences: server, options: { meals, matrix: [row("primary_protein")], operational: {}, global_sections: {} } }),
  updateMealPreferences: (...a) => mockPut(...a),
}));
import MealPreferencesSection from "../MealPreferencesSection.jsx";

afterEach(() => { cleanup(); mockPut.mockClear(); });

describe("meal preference persistence", () => {
  it("sends back every saved choice, including rows it does not know", () => {
    const out = toPayload(stored, meals);
    expect(out.lunch.primary_protein).toEqual(["beef"]);
    expect(out.lunch.future_row).toEqual(["x"]);
    expect(out.dinner).toMatchObject({ primary_protein: ["tofu"], distance: 5, nutrition: ["low_fat"] });
    expect(out.breakfast).toMatchObject({ cuisine: ["italian"], budget: 20, fav_dishes: false, primary_protein: [] });
  });

  it("adds several proteins, removes one, resets, per mealtime, and sends an explicit empty list", () => {
    let lunch = applyChoice(applyChoice(stored.lunch, PROTEIN, "chicken"), PROTEIN, "tofu");
    expect(toPayload({ ...stored, lunch }, meals).lunch.primary_protein).toEqual(["beef", "chicken", "tofu"]);
    lunch = applyChoice(lunch, PROTEIN, "beef");
    const out = toPayload({ ...stored, lunch }, meals);
    expect(out.lunch.primary_protein).toEqual(["chicken", "tofu"]);
    expect(out.dinner.primary_protein).toEqual(["tofu"]);
    expect(toPayload(resetAll(stored, meals, [PROTEIN]), meals).lunch.primary_protein).toEqual([]);
  });

  it("the screen auto-saves a protein choice and keeps the other mealtimes", async () => {
    render(<MealPreferencesSection />);
    await waitFor(() => expect(screen.getByText("Edit")).toBeTruthy());
    fireEvent.click(screen.getByText("Edit"));
    await waitFor(() => expect(screen.getByTestId("preference-matrix")).toBeTruthy());
    const cell = within(screen.getByTestId("cell-primary_protein-lunch"));
    fireEvent.click(cell.getByRole("button"));
    fireEvent.click(cell.getByRole("option", { name: /Chicken/ }));
    await waitFor(() => expect(mockPut).toHaveBeenCalled(), { timeout: 2000 });
    const sent = mockPut.mock.calls.at(-1)[0];
    expect(sent.lunch.primary_protein).toEqual(["beef", "chicken"]);
    expect(sent.dinner.primary_protein).toEqual(["tofu"]);
    expect(sent.breakfast.cuisine).toEqual(["italian"]);
  });
});
