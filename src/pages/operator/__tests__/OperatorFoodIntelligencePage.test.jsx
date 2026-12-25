/* @vitest-environment jsdom */
import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  getRestaurantFoodIntelligence: vi.fn(),
  getRestaurantFoodIntelligenceValues: vi.fn(),
  saveRestaurantFoodIntelligenceAssertion: vi.fn(),
  saveRestaurantFoodIntelligenceBulk: vi.fn(),
}));
vi.mock("../../../context/OperatorContext.jsx", () => ({ useOperator: () => ({ selectedRestaurant: { id: 7, restaurant_name: "Test Cafe" } }) }));
vi.mock("../../../lib/operatorApi.js", () => api);
vi.mock("../OperatorLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div> }));
import OperatorFoodIntelligencePage from "../OperatorFoodIntelligencePage.jsx";

const items = [
  { id: 1, name: "Wings", section: "Starters", attributes: [{ dimension_type: "preparation_method", value_slug: "prep:fried", source: "inferred" }], effective_attributes: [{ dimension_type: "preparation_method", value_slug: "prep:fried", source: "inferred" }], assertions: [] },
  { id: 2, name: "Fries", section: "Sides", attributes: [], effective_attributes: [], assertions: [] },
];

describe("OperatorFoodIntelligencePage", () => {
  beforeEach(() => {
    Object.values(api).forEach(fn => fn.mockReset());
    api.getRestaurantFoodIntelligence.mockResolvedValue({ items });
    api.getRestaurantFoodIntelligenceValues.mockResolvedValue({ values: [{ value_slug: "prep:fried", label: "Fried" }] });
    api.saveRestaurantFoodIntelligenceBulk.mockResolvedValue({ accepted: 2, rejected: 0, results: [] });
    api.saveRestaurantFoodIntelligenceAssertion.mockResolvedValue({ ok: true });
  });

  it("offers individual and attribute-centric bulk assignment using existing assignments", async () => {
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    expect((await screen.findByLabelText("Approved value")).value).toBe("prep:fried");
    fireEvent.click(screen.getByRole("button", { name: "Several items" }));
    const checks = await screen.findAllByRole("checkbox");
    expect(checks[0].checked).toBe(true);
    expect(checks[1].checked).toBe(false);
    fireEvent.click(checks[1]);
    fireEvent.click(screen.getByRole("button", { name: "Save for 2 selected" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceBulk).toHaveBeenCalled());
    const [, body] = api.saveRestaurantFoodIntelligenceBulk.mock.calls[0];
    expect(body.dimension_type).toBe("preparation_method");
    expect(body.changes).toEqual([
      { item_id: 1, status: "confirmed" },
      { item_id: 2, status: "added" },
    ]);
    expect(screen.getByText(/Your menu names, descriptions, prices and publication remain in Menu Worksheet/)).toBeTruthy();
  });
  it("saves a single confirmation with a request id", async () => {
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    await waitFor(() => expect(screen.getByLabelText("Approved value").value).toBe("prep:fried"));
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save food information" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceAssertion).toHaveBeenCalled());
    const [rid, body] = api.saveRestaurantFoodIntelligenceAssertion.mock.calls[0];
    expect(rid).toBe(7);
    expect(body).toMatchObject({ item_id: 1, dimension_type: "preparation_method", value_slug: "prep:fried", status: "confirmed" });
    expect(body.request_id).toMatch(/^[0-9a-f-]{36}$/i);
    expect(body).not.toHaveProperty("name");
  });

  it("blocks chain-linked items without a location grant", async () => {
    api.getRestaurantFoodIntelligence.mockResolvedValue({ items: [
      { ...items[0], chain_menu_item_id: 90, chain_authorized_dimensions: [] },
    ] });
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    await waitFor(() => expect(screen.getByLabelText("Approved value").value).toBe("prep:fried"));
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "1" } });
    expect(await screen.findByText(/needs approval for your location/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Save food information" }).disabled).toBe(true);
  });
  it("does not offer mealtime and sends food classification as a proposal that is shown as submitted for review", async () => {
    api.saveRestaurantFoodIntelligenceAssertion.mockResolvedValue({ ok: true, held: true });
    api.getRestaurantFoodIntelligenceValues.mockResolvedValue({ values: [{ value_slug: "1001", label: "Club Sandwich" }] });
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    const dims = [...screen.getByLabelText("Food detail").querySelectorAll("option")].map((o) => o.value);
    expect(dims).not.toContain("mealtime_suitability");
    expect(dims).toEqual(expect.arrayContaining(["culinary_style", "dish_family", "meal_function", "food_classification"]));
    fireEvent.change(screen.getByLabelText("Food detail"), { target: { value: "food_classification" } });
    await waitFor(() => expect(screen.getByLabelText("Approved value").value).toBe("1001"));
    expect(screen.getByRole("button", { name: "Several items" }).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save food information" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceAssertion).toHaveBeenCalled());
    expect(api.saveRestaurantFoodIntelligenceAssertion.mock.calls[0][1]).toMatchObject({ dimension_type: "food_classification", value_slug: "1001", status: "added" });
    expect(await screen.findByText(/Submitted for Menuply review/)).toBeTruthy();
  });

  it("offers an explicit complete-set confirmation only after a restaurant-confirmed value, and never implies it", async () => {
    const confirmed = { id: 1, name: "Wings", section: "Starters", attributes: [], assertions: [], complete_dimensions: [],
      effective_attributes: [{ dimension_type: "preparation_method", value_slug: "prep:fried", source: "restaurant_confirmed" }] };
    api.getRestaurantFoodIntelligence.mockResolvedValue({ items: [confirmed, { ...items[1] }] });
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    await waitFor(() => expect(screen.getByLabelText("Approved value").value).toBe("prep:fried"));
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "2" } });
    expect(screen.queryByRole("button", { name: "These are all of them" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "1" } });
    fireEvent.click(await screen.findByRole("button", { name: "These are all of them" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceAssertion).toHaveBeenCalled());
    expect(api.saveRestaurantFoodIntelligenceAssertion.mock.calls[0][1]).toMatchObject({ item_id: 1, dimension_type: "preparation_method", value_slug: "*", status: "complete" });
    // saving a single value afterwards sends a value action, never a completeness action
    api.saveRestaurantFoodIntelligenceAssertion.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Save food information" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceAssertion).toHaveBeenCalled());
    expect(api.saveRestaurantFoodIntelligenceAssertion.mock.calls[0][1].status).toBe("confirmed");
  });

  it("shows a confirmed complete set and offers to reopen it", async () => {
    api.getRestaurantFoodIntelligence.mockResolvedValue({ items: [{ id: 1, name: "Wings", section: "Starters", attributes: [], assertions: [], complete_dimensions: ["preparation_method"],
      effective_attributes: [{ dimension_type: "preparation_method", value_slug: "prep:fried", source: "restaurant_confirmed" }] }] });
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    fireEvent.change(screen.getByLabelText("Menu item"), { target: { value: "1" } });
    expect(await screen.findByText("Complete set confirmed")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Reopen this set" }));
    await waitFor(() => expect(api.saveRestaurantFoodIntelligenceAssertion).toHaveBeenCalled());
    expect(api.saveRestaurantFoodIntelligenceAssertion.mock.calls[0][1].status).toBe("incomplete");
  });
  it("keeps the restaurant and menu item when opened from a Menu Worksheet row", async () => {
    window.history.pushState({}, "", "/operator/food-intelligence?restaurant=7&item=2");
    render(<OperatorFoodIntelligencePage />);
    await screen.findByText("Help people find the dishes they want");
    await waitFor(() => expect(screen.getByLabelText("Menu item").value).toBe("2"));
    expect(api.getRestaurantFoodIntelligence).toHaveBeenCalledWith(7);
    window.history.pushState({}, "", "/");
  });
});
