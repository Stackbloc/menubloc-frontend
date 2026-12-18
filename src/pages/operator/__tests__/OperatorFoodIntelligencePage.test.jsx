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
});
