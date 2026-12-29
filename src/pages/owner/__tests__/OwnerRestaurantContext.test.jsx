/**
 * Persistent Restaurant Context Contract, website side (R-026). Do not weaken this to make a change pass.
 */
// @vitest-environment jsdom
import React from "react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";

const owner = { id: 1 };
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner }) }));
vi.mock("../../../lib/ownerApi.js", async (original) => ({
  ...(await original()),
  OWNER_API_BASE: "http://api.test",
  getMenuConsoleRestaurant: vi.fn(async (id) => ({
    restaurant: { id, restaurant_name: `Place ${id}`, address_line1: `${id} Main St`, city: "LA", state: "CA" },
  })),
  searchMenuConsoleRestaurants: vi.fn(async () => ({ restaurants: [] })),
}));

import * as ctx from "../../../lib/ownerRestaurantContext.js";
import { OWNER_ROUTE_SCOPES, ownerScreen } from "../../../lib/ownerScopeRegistry.js";
import OwnerRestaurantContextHeader from "../OwnerRestaurantContextHeader.jsx";

beforeEach(() => {
  window.sessionStorage.clear();
  window.localStorage.clear();
  ctx.resetRestaurantContext();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

let where;
let go;
function Probe() {
  const location = useLocation();
  go = useNavigate();
  where = location.pathname + location.search;
  return null;
}
const at = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <OwnerRestaurantContextHeader />
      <Probe />
    </MemoryRouter>
  );

describe("every owner route declares its scope", () => {
  it("covers App.jsx", () => {
    const app = readFileSync("src/App.jsx", "utf8");
    const routes = [...app.matchAll(/path="(\/owner[^"]*)"/g)].map((m) => m[1]);
    expect(routes.length).toBeGreaterThan(60);
    const declared = new Set(OWNER_ROUTE_SCOPES.map(([route]) => route));
    expect(routes.filter((route) => !declared.has(route))).toEqual([]);
  });

  it("tells restaurant, record, chain and all-restaurant screens apart", () => {
    expect(ownerScreen("/owner/restaurant-manager", "?restaurant=7")).toMatchObject({ scope: "restaurant", restaurantId: 7 });
    expect(ownerScreen("/owner/restaurant-manager", "?tab=activity").scope).toBe("filter");
    expect(ownerScreen("/owner/restaurant-manager", "?create=1").follows).toBe(false);
    expect(ownerScreen("/owner/deals").scope).toBe("global");
    expect(ownerScreen("/owner/restaurants/7/menus/3/edit")).toMatchObject({ scope: "record", restaurantId: 7 });
    expect(ownerScreen("/owner/bots/franchise-bot").scope).toBe("chain");
    expect(ownerScreen("/owner/bots/hours-bot").scope).toBe("global");
  });
});

describe("the active restaurant", () => {
  it("is per tab and per owner, never shared storage", () => {
    ctx.setActiveRestaurant({ id: 5, name: "A", address_line1: "1 A St" }, 1);
    expect(ctx.readActiveRestaurant(1).id).toBe(5);
    expect(ctx.readActiveRestaurant(2)).toBeNull();
    expect(window.localStorage.length).toBe(0);
  });

  it("is set by the address and picked up again by a bare restaurant screen", async () => {
    at("/owner/restaurant-manager?restaurant=5");
    await screen.findByText("Place 5");
    expect(screen.getByText(/#5$/)).toBeTruthy();
    expect(screen.getByText(/5 Main St/)).toBeTruthy();
    act(() => go("/owner/analytics"));
    expect(screen.queryByTestId("owner-active-restaurant")).toBeNull();
    expect(screen.queryByText("Place 5")).toBeNull();
    act(() => go("/owner/market-expansion"));
    expect(screen.getByText("Place 5")).toBeTruthy();
    expect(screen.getByText(/not limited to one restaurant/)).toBeTruthy();
    act(() => go("/owner/restaurant-manager"));
    await waitFor(() => expect(where).toBe("/owner/restaurant-manager?restaurant=5"));
    expect(ctx.restaurantHeaderFor("/api/owner/menu-uploads/u/publish")).toBe(5);
  });

  it("follows Back to another restaurant and Change restaurant stays cleared", async () => {
    at("/owner/restaurant-manager?restaurant=5");
    await screen.findByText("Place 5");
    act(() => go("/owner/restaurant-manager?restaurant=6"));
    await screen.findByText("Place 6");
    act(() => go(-1));
    await screen.findByText("Place 5");
    fireEvent.click(screen.getByText("Change restaurant"));
    await waitFor(() => expect(screen.queryByTestId("owner-active-restaurant")).toBeNull());
    expect(where).toBe("/owner/restaurant-manager");
    expect(ctx.readActiveRestaurant(1)).toBeNull();
  });

  it("shows no restaurant on any Platform page", () => {
    ctx.setActiveRestaurant({ id: 5, name: "Place 5", address_line1: "x", menuply_public_id: "" }, 1);
    at("/owner");
    for (const path of ["/owner", "/owner/diners/list", "/owner/reports", "/owner/videos", "/owner/ads", "/owner/bots/health-dept-bot", "/owner/bots/agent"]) {
      act(() => go(path));
      expect(screen.queryByTestId("owner-active-restaurant")).toBeNull();
      expect(screen.queryByTestId("owner-no-restaurant")).toBeNull();
    }
    expect(ctx.readActiveRestaurant(1).id).toBe(5);
  });

  it("reads the record after a search pick, so the header keeps the Menuply ID", async () => {
    // A search result has no Menuply ID.
    ctx.setActiveRestaurant({ id: 5, name: "Place 5", address_line1: "5 Main St" }, 1);
    expect(ctx.readActiveRestaurant(1).full).toBe(false);
    at("/owner/market-expansion");
    await waitFor(() => expect(ctx.readActiveRestaurant(1).full).toBe(true));
    expect(screen.getByText(/5 Main St/)).toBeTruthy();
    // Picking the same restaurant again keeps what was read.
    act(() => ctx.setActiveRestaurant({ id: 5, name: "Place 5", address_line1: "5 Main St" }, 1));
    expect(ctx.readActiveRestaurant(1).full).toBe(true);
  });

  it("changes restaurant in place on a page whose address names none (Menubot)", async () => {
    const api = await import("../../../lib/ownerApi.js");
    api.searchMenuConsoleRestaurants.mockResolvedValue({ restaurants: [{ id: 6, name: "Place 6", address_line1: "6 Main St" }] });
    ctx.setActiveRestaurant({ id: 5, name: "Place 5", address_line1: "x", menuply_public_id: "" }, 1);
    at("/owner/menubot");
    fireEvent.click(screen.getByText("Change restaurant"));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Place" } });
    fireEvent.click(await screen.findByTestId("owner-menu-restaurant-result"));
    await waitFor(() => expect(ctx.readActiveRestaurant(1).id).toBe(6));
    expect(where).toBe("/owner/menubot");
  });

  it("is not replaced by opening another restaurant's menu", async () => {
    ctx.setActiveRestaurant({ id: 5, name: "Place 5", address_line1: "x", menuply_public_id: "" }, 1);
    at("/owner/restaurants/9/menus/1/edit");
    expect(screen.getByText(/belongs to restaurant #9/)).toBeTruthy();
    expect(ctx.readActiveRestaurant(1).id).toBe(5);
    expect(ctx.restaurantHeaderFor("/api/owner/mims/items/1")).toBe(9);
  });

  it("asks before switching away from unsaved changes", async () => {
    at("/owner/restaurant-manager?restaurant=5");
    await screen.findByText("Place 5");
    act(() => ctx.setUnsavedChanges("x", 5, "restaurant details"));
    window.confirm = vi.fn(() => false);
    fireEvent.click(screen.getByText("Change restaurant"));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("restaurant details (restaurant #5)"));
    expect(where).toBe("/owner/restaurant-manager?restaurant=5");
  });
});

describe("drafts, running work and the server check", () => {
  it("keeps a draft with its own restaurant", () => {
    ctx.saveRestaurantDraft(5, "workspace", { files: ["a.pdf"] });
    expect(ctx.takeRestaurantDraft(6, "workspace")).toBeNull();
    expect(ctx.takeRestaurantDraft(5, "workspace")).toEqual({ files: ["a.pdf"] });
  });

  it("labels work already started with its own restaurant after the screen moves on", () => {
    ctx.setScreenRestaurant(6);
    expect(ctx.restaurantHeaderFor("/api/owner/menu-console/restaurants/5/menus/1")).toBe(6); // stale write: refused
    const done = ctx.beginRestaurantWork(5, "uploading");
    expect(ctx.restaurantHeaderFor("/api/owner/menu-console/restaurants/5/menus/1")).toBe(5);
    expect(ctx.asRestaurant(5, () => ctx.restaurantHeaderFor("/api/owner/menu-uploads/u/publish"))).toBe(5);
    expect(ctx.restaurantHeaderFor("/api/owner/menu-uploads/u/publish")).toBe(6);
    done();
    expect(ctx.restaurantHeaderFor("/api/owner/menu-console/restaurants/5/menus/1")).toBe(6);
  });

  it("adds the header to owner writes only, never to video requests", () => {
    const send = vi.fn();
    const target = { fetch: send };
    ctx.installOwnerRestaurantFetch("http://api.test", target);
    ctx.setScreenRestaurant(5);
    const init = { method: "POST", headers: { "Content-Type": "application/json" } };
    target.fetch("http://api.test/api/owner/restaurants/5/hours", init);
    expect(send.mock.lastCall[1].headers).toEqual({ "Content-Type": "application/json", "X-Owner-Restaurant-Id": "5" });
    for (const [url, options] of [
      ["http://api.test/api/owner/videos/upload/sign", init],
      ["http://api.test/api/owner/restaurants/5/deals/1/media/video", init],
      ["http://api.test/api/owner/restaurants/5", { method: "GET" }],
      ["http://api.test/menu-upload/start", init],
      ["https://elsewhere.test/api/owner/x", init],
    ]) {
      target.fetch(url, options);
      expect(send.mock.lastCall[1]).toBe(options);
    }
    ctx.setScreenRestaurant(null);
    target.fetch("http://api.test/api/owner/bots/nutribot/run", init);
    expect(send.mock.lastCall[1]).toBe(init);
  });

  it("checks the menu file upload, and a running upload keeps its own restaurant", () => {
    const send = vi.fn();
    const target = { fetch: send };
    ctx.installOwnerRestaurantFetch("http://api.test", target);
    const upload = (rid) => {
      const body = new FormData();
      body.append("restaurant_id", String(rid));
      target.fetch("http://api.test/menu-upload/pdf", { method: "POST", body });
      return send.mock.lastCall[1].headers?.["X-Owner-Restaurant-Id"] ?? null;
    };
    ctx.setScreenRestaurant(6);
    expect(upload(5)).toBe("6"); // started for 5 while 6 is on screen: the server refuses it
    const done = ctx.beginRestaurantWork(5, "uploading");
    expect(upload(5)).toBe("5");
    done();
    ctx.setScreenRestaurant(null);
    expect(upload(5)).toBeNull();
  });
});
