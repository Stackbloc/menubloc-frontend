/* @vitest-environment jsdom */
// 2026-12-04 · Plan 85: the open social strip, On the Way and Ask to join on the website.
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  getAvailability: vi.fn(),
  setRightNowVibe: vi.fn(),
  askToJoinSocialPlan: vi.fn(),
  listWantToEat: vi.fn(),
  createWantToEat: vi.fn(),
  deleteWantToEat: vi.fn(),
  getMenuItemLikeStatus: vi.fn(),
  likeMenuItem: vi.fn(),
  unlikeMenuItem: vi.fn(),
  getRestaurantFollowStatus: vi.fn(),
  followRestaurant: vi.fn(),
  unfollowRestaurant: vi.fn(),
}));
vi.mock("../../../lib/consumerApi.js", async (original) => ({ ...(await original()), ...api }));
vi.mock("../../../lib/foodActivityApi.js", async (original) => ({ ...(await original()), searchReportPlaces: async () => ({ results: [] }) }));
vi.mock("../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, profile: {} }) }));
vi.mock("../../../context/LanguageContext.jsx", () => ({ useLanguage: () => ({ language: "en", t: (_k, fallback) => fallback }) }));

import { parseAvailability } from "../../../lib/myVibe.js";
import { onTheWayLabel, parseOnTheWay } from "../../../lib/onTheWay.js";
import { seenStrips } from "../../../lib/socialStrip.js";
import MenuSocialTop from "../MenuSocialTop.jsx";
import OnTheWayActions from "../OnTheWayActions.jsx";
import OnTheWayModal from "../OnTheWayModal.jsx";
import OtwText from "../OtwText.jsx";

const restaurant = { id: 77, name: "Yard House", slug: "yard-house", city: "Los Angeles", state: "CA" };
const sections = [{ items: [{ menu_item_id: 501, name: "Pasta Carbonara", description: "Egg, pecorino" }] }];
const ORDER = ["Invite", "On the Way", "Share", "Endorse", "Wish List", "Fav"];

const idle = { availability: { available: true, audience: "connects", active_vibe: null } };
const going = {
  availability: {
    available: true,
    audience: "connects",
    active_vibe: {
      kind: "on_the_way",
      label: "🚶 OTW to try Pasta Carbonara",
      until: new Date(Date.now() + 3600e3).toISOString(),
      on_the_way: { id: 9, restaurant_id: 77, restaurant_name: "Yard House", menu_item_id: 501, item_name: "Pasta Carbonara", join: null },
    },
  },
};

const wrap = (node) => render(<MemoryRouter>{node}</MemoryRouter>);
const labels = (group) => within(group).getAllByRole("button").map((b) => b.textContent.replace("🚶", ""));

beforeEach(() => {
  seenStrips.clear();
  api.getAvailability.mockResolvedValue(idle);
  api.setRightNowVibe.mockResolvedValue(going);
  api.askToJoinSocialPlan.mockResolvedValue({ ok: true });
  api.listWantToEat.mockResolvedValue({ items: [] });
  api.getMenuItemLikeStatus.mockResolvedValue({ liked: false });
  api.getRestaurantFollowStatus.mockResolvedValue({ followed: false });
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("social strip", () => {
  it("opens for the picked dish, six actions in order", () => {
    wrap(<MenuSocialTop restaurant={restaurant} sections={sections} dishId="501" from="search" />);
    expect(screen.getByRole("region", { name: "Matches your search" }).textContent).toContain("Pasta Carbonara");
    expect(labels(screen.getByTestId("social-strip-dish"))).toEqual(ORDER);
  });

  it("is the restaurant strip, Wish List included, when no dish is named", () => {
    wrap(<MenuSocialTop restaurant={restaurant} sections={sections} />);
    expect(labels(screen.getByTestId("social-strip-restaurant"))).toEqual(ORDER);
  });

  it("starts On the Way with the restaurant and dish attached, then cancels it", async () => {
    wrap(<MenuSocialTop restaurant={restaurant} sections={sections} dishId="501" />);
    fireEvent.click(screen.getByTestId("social-on_the_way"));
    expect(screen.getByTestId("on-the-way-place").textContent).toBe("Yard House");
    expect(screen.getByTestId("on-the-way-dish").textContent).toBe("Pasta Carbonara");
    await waitFor(() => expect(screen.getByTestId("on-the-way-who").textContent).toContain("My Connects"));
    fireEvent.click(screen.getByTestId("on-the-way-start"));
    await screen.findByTestId("on-the-way-on");
    expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: "on_the_way", restaurant_id: 77, menu_item_id: 501 });
    api.setRightNowVibe.mockResolvedValue(idle);
    fireEvent.click(screen.getByTestId("on-the-way-cancel"));
    await waitFor(() => expect(screen.queryByTestId("on-the-way-sheet")).toBeNull());
    expect(api.setRightNowVibe).toHaveBeenLastCalledWith({ kind: null });
  });

  it("2026-12-05: keeps written and clip endorsement inside Endorse", () => {
    wrap(<MenuSocialTop restaurant={restaurant} sections={sections} dishId="501" />);
    fireEvent.click(screen.getByTestId("social-review"));
    expect(screen.getByTestId("menu-item-review-written")).toBeTruthy();
    expect(screen.getByTestId("menu-item-review-video")).toBeTruthy();
  });

  it("reads the vibe and lets a Connect ask once", async () => {
    expect(parseAvailability(going).activeVibe.onTheWay.restaurantId).toBe(77);
    const run = parseOnTheWay({ id: 9, restaurant_id: 77, restaurant_name: "Yard House", join: "ask" });
    wrap(<OnTheWayActions run={run} />);
    fireEvent.click(screen.getByText("Ask to join"));
    await screen.findByText("Asked");
    expect(api.askToJoinSocialPlan).toHaveBeenCalledWith("on_the_way", "9");
    expect(screen.queryByText("Ask to join")).toBeNull();
  });
});

// 2026-12-04 (Andre): where I'm headed in full, and a place that isn't on Menuply.
describe("On the Way wording and a typed place", () => {
  it("names the dish to try, else the restaurant", () => {
    expect(onTheWayLabel({ restaurantName: "Yard House", itemName: null })).toBe("🚶 OTW to Yard House");
    expect(onTheWayLabel({ restaurantName: "Yard House", itemName: "Pasta Carbonara" })).toBe("🚶 OTW to try Pasta Carbonara at Yard House");
  });

  it("starts with the typed name and optional address", async () => {
    wrap(<OnTheWayModal onClose={() => {}} />);
    fireEvent.change(screen.getByTestId("on-the-way-search"), { target: { value: "Tio Pepe Cart" } });
    fireEvent.click(screen.getByTestId("on-the-way-place-typed"));
    expect(screen.queryByTestId("on-the-way-dish-search")).toBeNull();
    fireEvent.change(screen.getByTestId("on-the-way-address"), { target: { value: "12 Main St" } });
    fireEvent.click(screen.getByTestId("on-the-way-start"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: "on_the_way", place_name: "Tio Pepe Cart", place_address: "12 Main St" }));
  });

  it("shows a typed place's address and no menu link", () => {
    const run = parseOnTheWay({ id: 10, restaurant_id: null, restaurant_name: "Tio Pepe Cart", place_address: "12 Main St", join: "ask" });
    wrap(<OnTheWayActions run={run} />);
    expect(screen.getByTestId("on-the-way-10-address").textContent).toBe("12 Main St");
    expect(screen.queryByTestId("on-the-way-10-menu")).toBeNull();
  });
});

// 2026-12-05 (Andre): the On Way sentence names the restaurant as a link, with or without a dish.
describe("OtwText", () => {
  const show = (run) => render(<MemoryRouter><OtwText run={run} /></MemoryRouter>);
  it("OTW to <restaurant> · OTW to try <dish> at <restaurant>, the restaurant linked", () => {
    show({ id: 1, restaurantId: 11, restaurantName: "Bossa Nova", itemName: null });
    show({ id: 2, restaurantId: 11, restaurantName: "Bossa Nova", itemName: "Pasta" });
    expect(screen.getByTestId("otw-text-1").textContent).toBe("🚶 OTW to Bossa Nova");
    expect(screen.getByTestId("otw-text-2").textContent).toBe("🚶 OTW to try Pasta at Bossa Nova");
    expect(screen.getByTestId("otw-place-1").getAttribute("href")).toBe("/restaurants/11");
    expect(screen.getByTestId("otw-place-2").getAttribute("href")).toBe("/restaurants/11");
  });
  it("a typed place links to its address in Maps", () => {
    show({ id: 3, restaurantId: null, restaurantName: "Taco Cart", address: "5th & Main" });
    expect(screen.getByTestId("otw-place-3").getAttribute("href")).toContain("google.com/maps");
  });
});
