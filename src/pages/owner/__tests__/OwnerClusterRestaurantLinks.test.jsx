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
          <Route path="/owner/restaurant-menu" element={<div>restaurant menu page</div>} />
        </Routes>
      </MemoryRouter>
    );

  it("the name opens that restaurant's menus", async () => {
    open();
    expect((await screen.findByRole("link", { name: "Aloha Cafe" })).getAttribute("href")).toBe("/owner/restaurant-manager?restaurant=2225&section=menus");
  });

  it("Get menu picks that restaurant and opens its Restaurant Menu screen", async () => {
    open();
    fireEvent.click(await screen.findByRole("link", { name: "Get menu" }));
    expect(screen.getByText("restaurant menu page")).toBeTruthy();
    expect(readActiveRestaurant(1)?.id).toBe(2225);
  });
});

// 2026-12-28 (Andre): "not published status does not update - either sent to CK or published".
describe("cluster menu status", () => {
  it("says sent, stuck or waiting instead of only Not published", async () => {
    const at = (id, name, extra) => ({ ...row, restaurant_id: id, name, ...extra });
    api.getOwnerClusters.mockResolvedValue({ clusters: [{ id: 37, name: "Little Tokyo", visibility: "PUBLIC" }] });
    api.getOwnerCluster.mockResolvedValue({ cluster: { id: 37, name: "Little Tokyo", visibility: "PUBLIC" }, summary: {}, restaurants: [
      at(1, "A", { menu_status: "sent_to_ck" }),
      at(2, "B", { menu_status: "send_failed", menu_job_id: "j2", menu_note: "CK cannot take it" }),
      at(3, "C", { menu_status: "waiting_review", menu_job_id: "j3" }),
      at(4, "D", { menu_status: "published", missing_menu: false }),
    ] });
    api.listAgentObjectives.mockResolvedValue({ objectives: [] });
    render(<MemoryRouter initialEntries={["/owner/clusters/37"]}><Routes><Route path="/owner/clusters/:clusterId" element={<OwnerClusters />} /></Routes></MemoryRouter>);
    expect(await screen.findByText("Sent to CK")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Send failed" }).getAttribute("href")).toBe("/owner/restaurant-menu?restaurant=2");
    expect(screen.getByRole("link", { name: "Send failed" }).getAttribute("title")).toBe("CK cannot take it");
    expect(screen.getByRole("link", { name: "Waiting for your review" }).getAttribute("href")).toBe("/owner/restaurant-menu?restaurant=3");
    expect(screen.getByText("Published")).toBeTruthy();
  });
});
