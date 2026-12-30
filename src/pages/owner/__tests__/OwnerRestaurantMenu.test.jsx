// 2026-12-28 (Andre): one restaurant, one screen — is it on Menuply, get it, or review and send it.
// @vitest-environment jsdom
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = [];
let menus = [];
let shown = { menuIds: [], count: 12 };
let jobs = [];
let list = [];
let verdict = "PASS";
let unresolved = [];
const waiting = { id: "j1", status: "awaiting_confirmation", restaurant_id: 5, target_type: "restaurant", scope: {}, preview_plan: {},
  research_report: { quality: { verdict: "PASS" }, menu_candidates: [{ name: "Bibimbap", price: 19.99 }] } };
vi.mock("../../../lib/ownerApi.js", () => ({
  getMenuConsoleRestaurant: vi.fn(async () => ({ restaurant: { id: 5, name: "Sample BBQ", city: "LA", state: "CA" } })),
  getMenuConsoleRestaurantMenus: vi.fn(async () => ({ menus })),
  getPublicMenuShown: vi.fn(async () => shown),
  getMenuWorkList: vi.fn(async () => ({ restaurants: list })),
  listKnowledgeBotJobs: vi.fn(async () => ({ jobs })),
  getKnowledgeBotJob: vi.fn(async () => ({ job: waiting })),
  getKnowledgeBotVerification: vi.fn(async () => ({
    verified: calls.includes("verify"), fingerprint: "f", quality: { verdict, reasons: ["45 of 54 unresolved"] },
    sources: [{ sha256: "a", url: "https://example.com/menu" }], lines: [], unresolved, rejected: [], set_aside: [],
  })),
  fetchKnowledgeBotSource: vi.fn(async () => new Blob(["Bibimbap"], { type: "text/plain" })),
  verifyKnowledgeBotJob: vi.fn(async () => calls.push("verify")),
  applyKnowledgeBotJob: vi.fn(async () => calls.push("apply")),
  createKnowledgeBotJob: vi.fn(async () => { calls.push("create"); return { job: { id: "new" } }; }),
  findKnowledgeBotMenu: vi.fn(async (id) => calls.push(`find ${id}`)),
  saveKnowledgeBotMenuItems: vi.fn(), updateKnowledgeBotJob: vi.fn(), uploadKnowledgeBotEvidence: vi.fn(),
  rejectKnowledgeBotJob: vi.fn(), reprocessKnowledgeBotSource: vi.fn(), listKnowledgeBotClusters: vi.fn(async () => ({})),
  lookupKnowledgeBotRestaurant: vi.fn(),
}));
vi.mock("../OwnerLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div>, OWNER_COLORS: {}, PageCard: ({ children }) => <div>{children}</div> }));
vi.mock("../MenuAddChoices.jsx", () => ({ default: () => null }));
vi.mock("../OwnerKnowledgeBot.jsx", () => ({ MenuEditor: () => <div>editor</div> }));
vi.mock("../OwnerMenuRestaurantFinder.jsx", () => ({ default: () => <div>finder</div> }));
vi.mock("../OwnerRestaurantContextHeader.jsx", () => ({ useActiveRestaurant: () => null }));
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner: null }) }));

import OwnerRestaurantMenu from "../OwnerRestaurantMenu.jsx";

const open = () => render(<MemoryRouter initialEntries={["/owner/restaurant-menu?restaurant=5"]}><OwnerRestaurantMenu /></MemoryRouter>);
beforeEach(() => { calls.length = 0; shown = { menuIds: [], count: 12 }; menus = []; jobs = []; list = []; verdict = "PASS"; unresolved = []; });
afterEach(cleanup);

describe("Restaurant menu screen", () => {
  it("a live menu: says yes and offers to view it", async () => {
    menus = [{ status: "published", item_count: 12 }];
    open();
    expect(await screen.findByText("On Menuply: yes, 12 items")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View menu ↗" }).getAttribute("href")).toBe("/public/restaurants/5/menu");
    expect(screen.queryByRole("button", { name: "Capture it from online" })).toBeNull();
  });

  it("counts only what diners see; the rest is named as not published", async () => {
    menus = [
      { id: 1, name: "Main Menu", status: "published", item_count: 8 },
      { id: 2, name: "Breakfast", status: "published", item_count: 1 },
      { id: 3, name: "Drinks", status: "published", item_count: 3 },
    ];
    shown = { menuIds: [1], count: 8 };
    open();
    expect(await screen.findByText("On Menuply: yes, 8 items")).toBeTruthy();
    expect(screen.getByTestId("menu-not-published").textContent).toBe("4 hidden items, not published (Breakfast 1, Drinks 3). Nothing was deleted.");
  });

  it("gives no number when the live menu can't be read", async () => {
    menus = [{ id: 1, status: "published", item_count: 12 }];
    shown = null;
    open();
    expect(await screen.findByText("On Menuply: yes")).toBeTruthy();
    expect(screen.queryByTestId("menu-not-published")).toBeNull();
  });

  it("no menu: says no, and captures it from online", async () => {
    menus = [{ status: "draft", item_count: 7 }];
    open();
    expect(await screen.findByText("On Menuply: no")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Capture it from online" }));
    await waitFor(() => expect(calls).toEqual(["create", "find new"]));
  });

  it("a waiting menu: open the source, then one Send button checks and sends", async () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    jobs = [waiting];
    list = [{ restaurant_id: 5, next: "ready", job_id: "j1" }];
    open();
    expect(await screen.findByText("A menu is waiting for you: 1 items")).toBeTruthy();
    const send = () => screen.getByRole("button", { name: "Publish" });
    const view = await screen.findByRole("button", { name: "Open https://example.com/menu" });
    await waitFor(() => expect(send().disabled).toBe(true));
    vi.spyOn(window, "open").mockImplementation(() => null);
    fireEvent.click(view);
    await waitFor(() => expect(send().disabled).toBe(false));
    expect(calls).toEqual([]);
    fireEvent.click(send());
    await waitFor(() => expect(calls).toEqual(["verify", "apply"]));
  });

  it("no tick boxes: left-out lines are listed and Send acknowledges them", async () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    vi.spyOn(window, "open").mockImplementation(() => null);
    jobs = [waiting];
    list = [{ restaurant_id: 5, next: "ready", job_id: "j1" }];
    unresolved = [{ id: "x", name: "Junk" }, { id: "y", name: "Scrambled combo", price: 19 }];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Open https://example.com/menu" }));
    const send = () => screen.getByRole("button", { name: "Publish" });
    await waitFor(() => expect(send().disabled).toBe(false));
    expect(screen.getByText("2 lines will be left out")).toBeTruthy();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(send());
    await waitFor(() => expect(calls).toEqual(["verify", "apply"]));
    const { verifyKnowledgeBotJob } = await import("../../../lib/ownerApi.js");
    expect(verifyKnowledgeBotJob).toHaveBeenLastCalledWith("j1", { fingerprint: "f", acknowledged: ["x", "y"] });
  });

  it("a badly read menu cannot be sent", async () => {
    jobs = [waiting];
    list = [{ restaurant_id: 5, next: "ready", job_id: "j1" }];
    verdict = "FAIL";
    open();
    expect(await screen.findByText("This menu can't be sent: it was read too badly.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("without a restaurant it is the menu list, one row each with the next step", async () => {
    list = [
      { restaurant_id: 5, name: "Sample BBQ", next: "ready", live: false, item_count: 3 },
      { restaurant_id: 6, name: "Blurry Diner", next: "needs_source", live: false },
      { restaurant_id: 7, name: "Done Cafe", next: null, live: true },
    ];
    render(<MemoryRouter initialEntries={["/owner/restaurant-menu"]}><OwnerRestaurantMenu /></MemoryRouter>);
    const row = await screen.findByRole("link", { name: /Sample BBQ/ });
    expect(row.getAttribute("href")).toBe("/owner/restaurant-menu?restaurant=5");
    expect(screen.queryByText("Blurry Diner")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Needs a better source (1)" }));
    expect(screen.getByRole("link", { name: /Blurry Diner/ }).textContent).toContain("Add photos or text");
    fireEvent.change(screen.getByLabelText("Find in this list"), { target: { value: "done" } });
    expect(screen.getByRole("link", { name: /Done Cafe/ }).textContent).toContain("View or edit");
  });

  it("after Publish it says what happened, with prices that were not changed", async () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    vi.spyOn(window, "open").mockImplementation(() => null);
    const { applyKnowledgeBotJob } = await import("../../../lib/ownerApi.js");
    applyKnowledgeBotJob.mockImplementationOnce(async () => ({ apply_result: {
      ck_status: "accepted", price_differences: [{ name: "Bibimbap", on_menu: 18, in_sources: 19.99 }],
    } }));
    jobs = [waiting];
    list = [{ restaurant_id: 5, next: "ready", job_id: "j1" }];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Open https://example.com/menu" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Publish" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    expect(await screen.findByText("Published. The menu is live.")).toBeTruthy();
    expect(screen.getByTestId("menu-send-result").textContent).toContain("Bibimbap: $18.00 on the menu, $19.99 in what you sent");
  });

  it("a rejected menu says so here, with CK's reason, even when a menu is already live", async () => {
    menus = [{ status: "published", item_count: 12 }];
    list = [{ restaurant_id: 5, next: null, live: true, ck: { status: "rejected", reason: "No dishes found." } }];
    open();
    const card = await screen.findByTestId("menu-rejected");
    expect(card.textContent).toContain("Nothing from it was published.");
    expect(card.textContent).toContain("No dishes found.");
  });
});

describe("Menu source beside the dishes (Andre 2026-12-30)", () => {
  const wideScreen = () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    window.matchMedia = () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
    jobs = [waiting];
    list = [{ restaurant_id: 5, next: "ready", job_id: "j1" }];
  };
  afterEach(() => { delete window.matchMedia; });

  it("wide window: the source shows by itself on the right, with the web page buttons", async () => {
    wideScreen();
    const popup = vi.spyOn(window, "open").mockImplementation(() => null);
    popup.mockClear();
    open();
    expect(await screen.findByTestId("menu-source-panel")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("tab", { name: /example\.com/ }).textContent).toContain("✓"));
    expect(popup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Open web page beside" }));
    expect(popup.mock.calls[0][0]).toBe("https://example.com/menu");
    expect(popup.mock.calls[0][2]).toContain("noopener");
    popup.mockRestore();
  });

  it("narrow window: no panel, and nothing is marked opened by itself", async () => {
    wideScreen();
    delete window.matchMedia;
    open();
    await screen.findByTestId("menubot-verification");
    expect(screen.queryByTestId("menu-source-panel")).toBeNull();
    expect(screen.queryByText("Bibimbap", { selector: "pre" })).toBeNull();
  });
});
