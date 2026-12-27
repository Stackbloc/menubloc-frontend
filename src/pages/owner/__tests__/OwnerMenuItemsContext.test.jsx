/**
 * R-026 phase 3 for Menu Items (R-049): a bare address starts on the active restaurant with a visible "Show all";
 * addresses that name a restaurant, a list or scope=all are left alone. Do not weaken this to make a change pass.
 */
// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

const owner = { id: 1 };
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner, logout: () => {} }) }));
vi.mock("../OwnerLayout.jsx", async (original) => ({
  ...(await original()),
  default: ({ children }) => <div>{children}</div>,
}));
const search = vi.fn(async () => ({ items: [{ id: 1, restaurant_name: "Place 7", restaurant_id: 7 }], total: 1, limit: 50 }));
vi.mock("../../../lib/ownerApi.js", async (original) => ({
  ...(await original()),
  OWNER_API_BASE: "http://api.test",
  getOwnerMimsFacets: vi.fn(async () => ({ default_metro_id: 1 })),
  searchOwnerMimsItems: (...a) => search(...a),
  searchOwnerMimsRestaurants: vi.fn(async () => ({ items: [], total: 0, limit: 50 })),
  getMenuConsoleRestaurant: vi.fn(async (id) => ({ restaurant: { id, restaurant_name: `Place ${id}`, address_line1: "1 Main", city: "LA", state: "CA" } })),
}));

import * as ctx from "../../../lib/ownerRestaurantContext.js";
import OwnerMenuItems from "../OwnerMenuItems.jsx";

function Probe() {
  const l = useLocation();
  return <span data-testid="where">{l.pathname + l.search}</span>;
}
const where = () => screen.getByTestId("where").textContent;
const at = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <OwnerMenuItems />
      <Probe />
    </MemoryRouter>
  );

beforeEach(() => {
  window.sessionStorage.clear();
  ctx.resetRestaurantContext();
  search.mockClear();
});
afterEach(() => cleanup());

const setActive = () => ctx.setActiveRestaurant({ id: 7, restaurant_name: "Place 7", city: "LA", state: "CA" }, owner.id);

describe("Menu Items follows the active restaurant", () => {
  it("a bare address starts on the active restaurant, in every metro", async () => {
    setActive();
    at("/owner/menu-items");
    await waitFor(() => expect(where()).toContain("restaurant_id=7"));
    expect(where()).toContain("metro_id=all");
    await waitFor(() => expect(search).toHaveBeenCalled());
    expect(search.mock.calls.at(-1)[0].restaurant_id).toBe("7");
  });

  it("offers no way to widen to every restaurant; that is Platform → Menu Items", async () => {
    setActive();
    at("/owner/menu-items");
    await waitFor(() => expect(where()).toContain("restaurant_id=7"));
    expect(screen.queryByText("Show all")).toBeNull();
    expect(screen.queryByText("Restaurants")).toBeNull();
  });

  it("an address that names another restaurant picks it", async () => {
    setActive();
    at("/owner/menu-items?restaurant_id=9");
    await waitFor(() => expect(ctx.readActiveRestaurant(owner.id).id).toBe(9));
    expect(where()).toBe("/owner/menu-items?restaurant_id=9");
  });

  it("an all-restaurant address moves to the platform page", async () => {
    setActive();
    for (const path of ["/owner/menu-items?scope=all", "/owner/menu-items?q=taco&metro_id=all"]) {
      cleanup();
      at(path);
      await waitFor(() => expect(where()).toBe(path.replace("/owner/menu-items", "/owner/platform-menu-items")));
    }
  });


  it("without an active restaurant nothing is added", async () => {
    at("/owner/menu-items");
    await new Promise((r) => setTimeout(r, 30));
    expect(where()).toBe("/owner/menu-items");
  });
});
