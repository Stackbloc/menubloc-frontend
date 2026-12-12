/* @vitest-environment jsdom */
/**
 * R-020 Customize Today matrix: website contract (permanent). Never edit to make a release pass.
 * Covers: persistence (auto-save), mealtime independence, all four multi-select kinds, single-select, Any behaviour,
 * OR semantics (alternatives, not cumulative), dropdown stays open and reopens with selections, Reset with
 * confirmation that keeps hidden saved preferences, shared Today colours, disabled-feature protection,
 * allergen notice/off state, no beverage preference in the active interface.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MEAL_WINDOWS } from "../../../../lib/todayHome.js";
import { applyChoice, cellLabel, cellValues, columnTones, resetMeal, visibleRows } from "../customizeMatrixModel.js";

const empty = () => ({ cuisine: [], category: [], diet: [], nutrition: [], restaurant_type: [], budget: null, distance: null, beverages_only: false, beverage_types: [], fav_dishes: true, fav_places: true });
const meals = [{ key: "breakfast", label: "Breakfast" }, { key: "lunch", label: "Lunch" }, { key: "dinner", label: "Dinner" }, { key: "late", label: "Late night" }];
const opt = (...labels) => labels.map((l) => ({ key: l.toLowerCase().replace(/\W+/g, "_"), label: l }));
// Same shape the server sends (options.matrix). The four multi kinds are exercised with stand-in options in the model
// tests; only operational rows are ever rendered.
const MATRIX = [
  { key: "cuisine", label: "Cuisine", control: "multi", operational: true, stored: "cuisine", options: [{ key: "american", label: "American" }, { key: "asian", label: "Asian" }, { key: "italian", label: "Italian" }] },
  { key: "budget", label: "Budget", control: "single", operational: true, stored: "budget", options: [5, 10, 15].map((n) => ({ key: String(n), label: `$${n}` })) },
  { key: "restaurant_type", label: "Restaurant Type", control: "multi", operational: true, stored: "restaurant_type", options: [{ key: "full_service", label: "Table service" }, { key: "fast_food", label: "Fast food" }, { key: "cafe", label: "Café" }] },
  { key: "food_type", label: "Food Type", control: "multi", operational: false, stored: "category", options: [] },
  { key: "meal_style", label: "Meal Style", control: "single", operational: false, options: [] },
  { key: "sugar_level", label: "Sugar Level", control: "single", operational: false, options: [] },
];
const withPrefs = (over = {}) => ({ breakfast: empty(), lunch: empty(), dinner: empty(), late: empty(), ...over });
let serverPrefs;
const mockGet = vi.fn(async () => ({ ok: true, preferences: serverPrefs, options: { meals, matrix: MATRIX, operational: { beverages_only: false }, global_sections: { dietary_lifestyle: { operational: false }, allergens: { operational: false, notice: "Always confirm ingredients and cross-contact risks with the restaurant." } } } }));
const mockPut = vi.fn(async (prefs) => ({ ok: true, preferences: prefs }));
vi.mock("../../../../lib/consumerApi.js", () => ({ getMealPreferences: (...a) => mockGet(...a), updateMealPreferences: (...a) => mockPut(...a) }));
import MealPreferencesSection from "../MealPreferencesSection.jsx";

beforeEach(() => {
  serverPrefs = withPrefs();
  vi.useRealTimers();
});
afterEach(() => {
  cleanup();
  mockPut.mockClear();
});

const open = async () => {
  render(<MealPreferencesSection />);
  await waitFor(() => expect(screen.getByText("Edit")).toBeTruthy());
  fireEvent.click(screen.getByText("Edit"));
  await waitFor(() => expect(screen.getByTestId("preference-matrix")).toBeTruthy());
};
const cell = (row, meal) => within(screen.getByTestId(`cell-${row}-${meal}`));
const lastSave = async (n = 1) => {
  await waitFor(() => expect(mockPut.mock.calls.length).toBeGreaterThanOrEqual(n), { timeout: 2000 });
  return mockPut.mock.calls[mockPut.mock.calls.length - 1][0];
};

describe("matrix model", () => {
  const rows = (control, stored) => [{ key: stored, label: stored, control, stored, options: opt("Chicken", "Fish", "Beef") }];
  it.each(["cuisine", "category", "nutrition", "diet"])("multi-select %s: Any clears, an option drops Any, clearing all returns to Any, OR list", (stored) => {
    const row = rows("multi", stored)[0];
    let m = applyChoice(empty(), row, "chicken");
    m = applyChoice(m, row, "fish");
    expect(cellValues(m, row)).toEqual(["chicken", "fish"]); // alternatives, not both required
    expect(cellLabel(m, row)).toBe("2 selected");
    expect(cellLabel(applyChoice(empty(), row, "beef"), row)).toBe("Beef");
    expect(cellLabel(applyChoice(m, row, null), row)).toBe("Any"); // Any clears the rest
    const back = applyChoice(applyChoice(empty(), row, "beef"), row, "beef");
    expect(cellLabel(back, row)).toBe("Any"); // clearing the last returns to Any
  });
  it("single-select budget: Any, one value, replaced not accumulated; a saved odd amount stays listed", () => {
    const row = MATRIX[1];
    let m = applyChoice(empty(), row, "10");
    expect(m.budget).toBe(10);
    m = applyChoice(m, row, "15");
    expect(m.budget).toBe(15);
    expect(applyChoice(m, row, null).budget).toBeNull();
    expect(cellLabel({ ...empty(), budget: 12 }, row)).toBe("$12");
  });
  it("only operational rows are visible", () => {
    expect(visibleRows({ matrix: MATRIX }).map((r) => r.key)).toEqual(["cuisine", "budget", "restaurant_type"]);
  });
  it("Reset clears what the screen shows and keeps saved choices it does not show", () => {
    const m = resetMeal({ ...empty(), cuisine: ["asian"], budget: 10, restaurant_type: ["cafe"], distance: 3, fav_dishes: false, beverages_only: true }, visibleRows({ matrix: MATRIX }));
    expect([m.cuisine, m.budget, m.restaurant_type]).toEqual([[], null, []]);
    expect([m.distance, m.fav_dishes, m.beverages_only]).toEqual([3, false, true]);
  });
});

describe("shared Today colours", () => {
  it("columns use Today's own meal colours (no second palette)", async () => {
    const tones = columnTones(MEAL_WINDOWS);
    for (const w of MEAL_WINDOWS) expect(tones[w.key]).toEqual({ ink: w.color, tint: w.soft });
    await open();
    const hex = (c) => c.toLowerCase();
    for (const w of MEAL_WINDOWS) {
      const rgb = (h) => `rgb(${parseInt(h.slice(1, 3), 16)}, ${parseInt(h.slice(3, 5), 16)}, ${parseInt(h.slice(5, 7), 16)})`;
      expect(screen.getByTestId(`head-${w.key}`).style.background).toBe(rgb(hex(w.color)));
      expect(screen.getByTestId(`cell-cuisine-${w.key}`).style.background).toBe(rgb(hex(w.soft)));
    }
  });
});

describe("screen", () => {
  it("shows only working rows; never unsupported rows, beverages, Advanced or allergen controls", async () => {
    await open();
    expect(screen.getAllByText("Cuisine").length).toBeGreaterThan(0);
    expect(screen.getByText("Budget")).toBeTruthy();
    for (const hidden of ["Food Type", "Meal Style", "Sugar Level", "Dietary Lifestyle", "Allergens to Avoid"]) expect(screen.queryByText(hidden)).toBeNull();
    expect(screen.queryByText(/bever/i)).toBeNull();
    expect(screen.queryByText(/Advanced/)).toBeNull();
  });

  it("multi-select dropdown stays open, shows Any / name / N selected, reopens with selections, and auto-saves", async () => {
    await open();
    fireEvent.click(cell("cuisine", "lunch").getByRole("button"));
    const list = screen.getByRole("listbox", { name: "Cuisine, Lunch" });
    fireEvent.click(within(list).getByRole("option", { name: /Asian/ }));
    expect(screen.getByRole("listbox", { name: "Cuisine, Lunch" })).toBeTruthy(); // still open
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Italian/ }));
    expect(within(screen.getByRole("listbox")).getByRole("option", { name: /Any/ }).getAttribute("aria-selected")).toBe("false");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(cell("cuisine", "lunch").getByRole("button").textContent).toContain("2 selected");
    // reopen: both still ticked
    fireEvent.click(cell("cuisine", "lunch").getByRole("button"));
    const again = within(screen.getByRole("listbox"));
    expect(again.getByRole("option", { name: /Asian/ }).getAttribute("aria-selected")).toBe("true");
    expect(again.getByRole("option", { name: /Italian/ }).getAttribute("aria-selected")).toBe("true");
    const sent = await lastSave();
    expect(sent.lunch.cuisine).toEqual(["asian", "italian"]);
  });

  it("restaurant type is a multi-select with Table service, Fast food and Café", async () => {
    await open();
    fireEvent.click(cell("restaurant_type", "dinner").getByRole("button"));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Café/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Fast food/ }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(cell("restaurant_type", "dinner").getByRole("button").textContent).toContain("2 selected");
    expect((await lastSave()).dinner.restaurant_type).toEqual(["cafe", "fast_food"]);
  });

  it("Any in a multi-select clears the others", async () => {
    await open();
    fireEvent.click(cell("cuisine", "dinner").getByRole("button"));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /American/ }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: /Any/ }));
    expect(cell("cuisine", "dinner").getByRole("button").textContent).toContain("Any");
  });

  it("single-select closes on pick; mealtimes are independent; persistence round-trips", async () => {
    await open();
    fireEvent.click(cell("budget", "breakfast").getByRole("button"));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "$10" }));
    expect(screen.queryByRole("listbox")).toBeNull();
    const sent = await lastSave();
    expect(sent.breakfast.budget).toBe(10);
    expect(sent.lunch.budget).toBeNull();
    expect(cell("budget", "lunch").getByRole("button").textContent).toContain("Any");
    cleanup();
    serverPrefs = withPrefs({ breakfast: { ...empty(), budget: 10 } });
    await open();
    expect(cell("budget", "breakfast").getByRole("button").textContent).toContain("$10");
    expect(cell("budget", "lunch").getByRole("button").textContent).toContain("Any");
  });

  it("Reset asks first, then clears every mealtime to Any and keeps hidden saved choices", async () => {
    serverPrefs = withPrefs({ lunch: { ...empty(), cuisine: ["asian"], budget: 15, distance: 4, fav_places: false } });
    await open();
    fireEvent.click(screen.getByText("Reset preferences"));
    expect(mockPut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Cancel"));
    expect(cell("cuisine", "lunch").getByRole("button").textContent).toContain("Asian");
    fireEvent.click(screen.getByText("Reset preferences"));
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    const sent = await lastSave();
    expect([sent.lunch.cuisine, sent.lunch.budget]).toEqual([[], null]);
    expect(sent.lunch.distance).toBe(4);
    expect(sent.lunch.fav_places).toBe(false);
  });
});
