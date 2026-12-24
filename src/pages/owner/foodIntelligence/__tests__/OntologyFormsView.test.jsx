import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../../lib/ownerFoodIntelligenceApi.js", () => ({
  fiApi: {
    ontologyConcepts: vi.fn(async () => ({ concepts: [], roots: [] })),
    ontologyForms: vi.fn(),
  },
}));
import { fiApi } from "../../../../lib/ownerFoodIntelligenceApi.js";
import FoodOntologyHome from "../OntologyConcepts.jsx";

const data = {
  forms: [
    { facet_id: "form:sandwich", label: "Sandwich", key_count: 2, dish_count: 12, keys: [
      { key: 1241000, label: "Breakfast Sandwich (egg on bread)", path: ["Breakfast", "Breakfast Sandwiches & Wraps", "Breakfast Sandwich (egg on bread)"], inherited: false, dishes: 7 },
      { key: 111000, label: "Fried Chicken Sandwich", path: ["Sandwiches & Handhelds", "Chicken Sandwiches", "Fried Chicken Sandwich"], inherited: true, dishes: 5 },
    ] },
    { facet_id: "form:bowl", label: "Bowl", key_count: 0, dish_count: 0, keys: [] },
  ],
  not_applicable: { key_count: 1, keys: [{ key: 1121100, label: "Iced Coffee", path: ["Beverages", "Coffee", "Iced Coffee"], inherited: false, dishes: 0 }] },
  unknown: { key_count: 1, keys: [{ key: 1061000, label: "Donut / Doughnut", path: ["Desserts", "Pastries & Donuts", "Donut / Doughnut"], inherited: false, dishes: 0 }] },
  stats: { leaf_keys: 4, with_form: 2, unknown: 1, not_applicable: 1, coverage_pct: 50 },
};

describe("Food Ontology: By food form", () => {
  beforeEach(() => { fiApi.ontologyForms.mockResolvedValue(data); });
  it("groups food types by governed form, keeps unknown apart from 'no form applies', and never lists Breakfast as a form", async () => {
    render(<MemoryRouter initialEntries={["/owner/food-intelligence/food_ontology?view=forms"]}><FoodOntologyHome /></MemoryRouter>);
    await waitFor(() => expect(screen.getByText(/Sandwich/)).toBeTruthy());
    expect(screen.getByText(/2 of 4 food types have a governed form \(50%\)/)).toBeTruthy();
    expect(screen.getByText(/No physical form applies/)).toBeTruthy();
    expect(screen.getByText(/not a finding that no form applies/)).toBeTruthy();
    expect(screen.queryByText(/^▸ Breakfast\b/)).toBeNull();
    expect(screen.queryByText(/Bowl/)).toBeNull(); // a form with no food types is not listed
    fireEvent.click(screen.getByText(/▸ Sandwich/));
    expect(screen.getByText("Breakfast Sandwich (egg on bread)")).toBeTruthy();
    expect(screen.getByText("Fried Chicken Sandwich")).toBeTruthy();
    expect(screen.getByText("inherited")).toBeTruthy();
    expect(fiApi.ontologyForms).toHaveBeenCalledTimes(1);
  });
});
