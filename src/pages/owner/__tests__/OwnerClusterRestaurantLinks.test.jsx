// 2026-12-28 (Andre: "make each restaurant clickable so that I can start work on each profile").
import React from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OwnerClusters from "../OwnerClusters.jsx";
import * as api from "../../../lib/ownerApi.js";
import { readActiveRestaurant } from "../../../lib/ownerRestaurantContext.js";

vi.mock("../../../lib/ownerApi.js", async (original) => {
  const real = await original();
  return Object.fromEntries(Object.entries(real).map(([k, v]) => [k, typeof v === "function" ? vi.fn(async () => ({})) : v]));
});
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner: { id: 1 } }) }));
vi.mock("../OwnerLayout.jsx", async (original) => ({ ...(await original()), default: ({ children }) => <div>{children}</div> }));

const row = { restaurant_id: 2225, name: "Aloha Cafe", missing_menu: true, address_gaps: [], consumer_visible: true };

describe("cluster restaurant links", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    api.getOwnerClusters.mockResolvedValue({ clusters: [{ id: 37, name: "Little Tokyo", visibility: "PUBLIC" }] });
    api.getOwnerCluster.mockResolvedValue({ cluster: { id: 37, name: "Little Tokyo", visibility: "PUBLIC" }, restaurants: [row], summary: {} });
    api.listAgentObjectives.mockResolvedValue({ objectives: [] });
  });

  const open = () =>
    render(
      <MemoryRouter initialEntries={["/owner/clusters/37"]}>
        <Routes>
          <Route path="/owner/clusters/:clusterId" element={<OwnerClusters />} />
          <Route path="/owner/menubot" element={<div>menubot page</div>} />
        </Routes>
      </MemoryRouter>
    );

  it("the name opens that restaurant's menus", async () => {
    open();
    expect((await screen.findByRole("link", { name: "Aloha Cafe" })).getAttribute("href")).toBe("/owner/restaurant-manager?restaurant=2225&section=menus");
  });

  it("Get menu picks that restaurant and opens Menubot", async () => {
    open();
    fireEvent.click(await screen.findByRole("link", { name: "Get menu" }));
    expect(screen.getByText("menubot page")).toBeTruthy();
    expect(readActiveRestaurant(1)?.id).toBe(2225);
  });
});
