/* @vitest-environment jsdom */

import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  getCravingDemand: vi.fn(),
  createCravingOffer: vi.fn(),
  listRestaurantMealIntel: vi.fn(),
  publishRestaurantMealIntel: vi.fn(),
  archiveRestaurantMealIntel: vi.fn(),
}));

vi.mock("../../../lib/operatorApi.js", () => api);

import CravingDemandSection from "../CravingDemandSection.jsx";

const DEMAND = {
  ok: true,
  city: "Dothan",
  foods: [
    {
      food_key: 7,
      label: "Pizza",
      craving_now: 12,
      asked_for_you: "under 5",
      by_meal: { breakfast: "under 5", lunch: 6, dinner: "under 5", late: "under 5" },
    },
  ],
};

describe("CravingDemandSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getCravingDemand.mockResolvedValue(DEMAND);
    api.listRestaurantMealIntel.mockResolvedValue({
      items: [
        { id: 1, food_interest_key: "craving:7", title: "Slice deal", status: "draft" },
        { id: 2, food_interest_key: "burger", title: "Burger news", status: "draft" },
      ],
    });
  });
  afterEach(cleanup);

  it("prints counts as sent and lists only craving offers", async () => {
    render(<CravingDemandSection restaurantId={9} />);
    const card = await screen.findByTestId("operator-cravings");
    await screen.findByText("Slice deal");
    expect(card.textContent).toContain("Craving now: 12");
    expect(card.textContent).toContain("Asked for you by name: under 5");
    expect(card.textContent).toContain("Lunch: 6");
    expect(screen.queryByText("Burger news")).toBeNull();
  });

  it("renders nothing while cravings are switched off", async () => {
    api.getCravingDemand.mockRejectedValue(Object.assign(new Error("Not found"), { payload: { code: "craving_off" } }));
    const { container } = render(<CravingDemandSection restaurantId={9} />);
    await waitFor(() => expect(api.getCravingDemand).toHaveBeenCalled());
    await Promise.resolve();
    expect(container.innerHTML).toBe("");
  });

  it("creates an offer for the food picked", async () => {
    api.createCravingOffer.mockResolvedValue({
      item: { id: 3, food_interest_key: "craving:7", title: "Two for one", status: "published" },
    });
    render(<CravingDemandSection restaurantId={9} />);
    fireEvent.change(await screen.findByLabelText("Offer title"), { target: { value: "Two for one" } });
    fireEvent.click(screen.getByText("Create craving offer"));
    await screen.findByText("Two for one");
    expect(api.createCravingOffer).toHaveBeenCalledWith(9, {
      food_key: 7,
      title: "Two for one",
      detail: "",
      hours: 24,
      publish: true,
    });
  });
});
