/**
 * R-026 phase 3 (R-049): list screens start on the active restaurant with a visible "Show all"; a search, a filter or
 * scope=all looks across every restaurant. Do not weaken this to make a change pass.
 */
// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const owner = { id: 1 };
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner, logout: () => {} }) }));
vi.mock("../OwnerLayout.jsx", async (original) => ({
  ...(await original()),
  default: ({ children }) => <div>{children}</div>,
}));
const operations = vi.fn(async () => ({ restaurants: [], pagination: { page: 1, page_size: 10, total: 0 } }));
const intelligence = vi.fn(async () => ({ restaurants: [], pagination: { page: 1, limit: 50, total: 0 } }));
vi.mock("../../../lib/ownerApi.js", async (original) => ({
  ...(await original()),
  OWNER_API_BASE: "http://api.test",
  getOwnerMimsFacets: vi.fn(async () => ({ default_metro_id: 1 })),
  getOwnerRestaurantMarkets: vi.fn(async () => ({ markets: [] })),
  getOwnerRestaurantCuisines: vi.fn(async () => ({ cuisines: [] })),
  getOwnerRestaurantOperationClusters: vi.fn(async () => ({ clusters: [] })),
  getOwnerRestaurantCoverage: vi.fn(async () => ({ gaps: [] })),
  getOwnerRestaurantOperations: (p) => operations(p),
  searchOwnerRestaurants: (p) => intelligence(p),
  getOwnerRestaurantsSummary: vi.fn(async () => ({ summary: null })),
}));
vi.mock("../../../lib/ownerHeldMenusApi.js", () => ({
  getHeldMenus: vi.fn(async () => ({
    menus: [
      { hold_id: 1, restaurant: { id: 7, name: "Held Seven" }, reasons: [] },
      { hold_id: 2, restaurant: { id: 9, name: "Held Nine" }, reasons: [] },
    ],
  })),
  getHeldMenu: vi.fn(),
  resolveHeldMenu: vi.fn(),
}));

import * as ctx from "../../../lib/ownerRestaurantContext.js";
import OwnerRestaurantManagement from "../OwnerRestaurantManagement.jsx";
import OwnerRestaurants from "../OwnerRestaurants.jsx";
import OwnerHeldMenus from "../OwnerHeldMenus.jsx";

const at = (element, path = "/x") => render(<MemoryRouter initialEntries={[path]}>{element}</MemoryRouter>);
const setActive = () => ctx.setActiveRestaurant({ id: 7, restaurant_name: "Place 7", city: "LA", state: "CA" }, owner.id);
const last = (fn) => fn.mock.calls.at(-1)?.[0];

beforeEach(() => {
  window.sessionStorage.clear();
  ctx.resetRestaurantContext();
  operations.mockClear();
  intelligence.mockClear();
});
afterEach(() => cleanup());

describe("Restaurant Management", () => {
  it("shows only the picked restaurant, in every metro, with no search beside it", async () => {
    setActive();
    at(<OwnerRestaurantManagement />);
    await waitFor(() => expect(last(operations)?.restaurant_id).toBe("7"));
    expect(last(operations).metro_id).toBeUndefined();
    expect(screen.queryByPlaceholderText("Name, city or #ID")).toBeNull();
    expect(screen.queryByText("Show all")).toBeNull();
    expect(screen.getByText("Deals").getAttribute("href")).toBe("/owner/restaurant-manager?restaurant=7&section=deals");
  });

  it("the full list searches every restaurant from the default metro", async () => {
    setActive();
    at(<OwnerRestaurantManagement />, "/x?scope=all");
    await waitFor(() => expect(last(operations)?.metro_id).toBe("1"));
    expect(last(operations).restaurant_id).toBeUndefined();
    fireEvent.change(screen.getByPlaceholderText("Name, city or #ID"), { target: { value: "taco" } });
    await waitFor(() => expect(last(operations).q).toBe("taco"));
  });
});

describe("Restaurant Intelligence", () => {
  it("starts on the active restaurant; scope=all is left alone", async () => {
    setActive();
    at(<OwnerRestaurants />);
    await waitFor(() => expect(last(intelligence)?.restaurant_id).toBe("7"));
    cleanup();
    intelligence.mockClear();
    at(<OwnerRestaurants />, "/x?scope=all");
    await waitFor(() => expect(intelligence).toHaveBeenCalled());
    expect(last(intelligence).restaurant_id).toBeUndefined();
  });
});

describe("Held menus", () => {
  it("shows only the active restaurant's holds until Show all", async () => {
    setActive();
    at(<OwnerHeldMenus />);
    await screen.findByText("Held Seven");
    expect(screen.queryByText("Held Nine")).toBeNull();
    fireEvent.click(screen.getByText("Show all"));
    await screen.findByText("Held Nine");
  });

  it("without an active restaurant everything is listed", async () => {
    at(<OwnerHeldMenus />);
    await screen.findByText("Held Nine");
    expect(screen.queryByText("Show all")).toBeNull();
  });
});
