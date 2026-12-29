// 2026-12-28 (Andre): "retrieve menu online option here?" — the restaurant's Menus page starts Menubot's search.
import React from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OwnerMenuCreateWorkspace from "../OwnerMenuCreateWorkspace.jsx";
import * as api from "../../../lib/ownerApi.js";

vi.mock("../../../lib/ownerApi.js", async (original) => {
  const real = await original();
  return Object.fromEntries(Object.entries(real).map(([k, v]) => [k, typeof v === "function" ? vi.fn(async () => ({})) : v]));
});
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner: { id: 1 } }) }));

const restaurant = { id: 2225, restaurant_name: "Aloha Cafe", city: "Los Angeles", state: "CA" };
function Where() {
  const l = useLocation();
  return <div data-testid="where">{l.pathname + l.search}</div>;
}
const open = () =>
  render(
    <MemoryRouter initialEntries={["/owner/restaurant-manager?restaurant=2225&section=menus"]}>
      <Routes>
        <Route path="/owner/restaurant-manager" element={<OwnerMenuCreateWorkspace embedded />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>
  );

describe("Find menu online", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getMenuConsoleRestaurant.mockResolvedValue({ restaurant });
    api.getMenuConsoleRestaurantMenus.mockResolvedValue({ menus: [] });
    api.createKnowledgeBotJob.mockResolvedValue({ job: { id: "j1" } });
  });

  it("searches for this restaurant and opens the result in Menubot, publishing nothing", async () => {
    api.findKnowledgeBotMenu.mockResolvedValue({ ok: true });
    open();
    fireEvent.click(await screen.findByTestId("owner-menu-find-online"));
    await waitFor(() => expect(screen.getByTestId("where").textContent).toBe("/owner/menubot?job=j1"));
    expect(api.createKnowledgeBotJob).toHaveBeenCalledWith(
      expect.objectContaining({ restaurant_id: 2225, target_name: "Aloha Cafe", target_location: "Los Angeles, CA", reference_urls: [] })
    );
    expect(api.findKnowledgeBotMenu).toHaveBeenCalledWith("j1");
    expect(api.publishUpload).not.toHaveBeenCalled();
  });

  it("says why when the search fails and links to the job", async () => {
    api.findKnowledgeBotMenu.mockRejectedValue(new Error("No menu found"));
    open();
    fireEvent.click(await screen.findByTestId("owner-menu-find-online"));
    expect((await screen.findByRole("alert")).textContent).toContain("No menu found");
    expect(screen.getByText("Open it in Menubot to add a link or photos").getAttribute("href")).toBe("/owner/menubot?job=j1");
  });
});

// 2026-12-28 (Andre): "where is the menu we've been working on?" — a read menu was invisible here until published.
describe("A menu waiting for review", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getMenuConsoleRestaurant.mockResolvedValue({ restaurant });
    api.getMenuConsoleRestaurantMenus.mockResolvedValue({ menus: [] });
  });

  it("is linked from the restaurant's Menus page; other restaurants' and finished jobs are not", async () => {
    api.listKnowledgeBotJobs.mockResolvedValue({ jobs: [
      { id: "other", restaurant_id: 7, status: "awaiting_approval" },
      { id: "done", restaurant_id: 2225, status: "completed" },
      { id: "j9", restaurant_id: 2225, status: "awaiting_approval", stats: { menu_item_count: 32 } },
    ] });
    open();
    const line = await screen.findByTestId("owner-menu-waiting");
    expect(line.textContent).toContain("A menu is waiting for your review, not published yet (32 items).");
    expect(screen.getByText("Review it in Menubot").getAttribute("href")).toBe("/owner/menubot?job=j9");
    expect(api.listKnowledgeBotJobs).toHaveBeenCalledWith(expect.objectContaining({ restaurant_id: 2225 }));
  });

  it("does not call a read that found nothing a menu waiting for review", async () => {
    api.listKnowledgeBotJobs.mockResolvedValue({ jobs: [
      { id: "empty", restaurant_id: 2225, status: "awaiting_approval", research_report: { menu_candidates: [] } },
    ] });
    open();
    expect((await screen.findByTestId("owner-menu-read-nothing")).textContent).toContain("found no menu items");
    expect(screen.queryByTestId("owner-menu-waiting")).toBeNull();
  });
});
