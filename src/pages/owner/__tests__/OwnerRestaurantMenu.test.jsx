// 2026-12-28 (Andre): one restaurant, one screen — is it on Menuply, get it, or review and send it.
// @vitest-environment jsdom
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const calls = [];
let menus = [];
let jobs = [];
let verdict = "PASS";
let unresolved = [];
const waiting = { id: "j1", status: "awaiting_confirmation", restaurant_id: 5, target_type: "restaurant", scope: {}, preview_plan: {},
  research_report: { quality: { verdict: "PASS" }, menu_candidates: [{ name: "Bibimbap", price: 19.99 }] } };
vi.mock("../../../lib/ownerApi.js", () => ({
  getMenuConsoleRestaurant: vi.fn(async () => ({ restaurant: { id: 5, name: "Sample BBQ", city: "LA", state: "CA" } })),
  getMenuConsoleRestaurantMenus: vi.fn(async () => ({ menus })),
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

import OwnerRestaurantMenu, { menuWaiting } from "../OwnerRestaurantMenu.jsx";

const open = () => render(<MemoryRouter initialEntries={["/owner/restaurant-menu?restaurant=5"]}><OwnerRestaurantMenu /></MemoryRouter>);
beforeEach(() => { calls.length = 0; menus = []; jobs = []; verdict = "PASS"; unresolved = []; });
afterEach(cleanup);

describe("Restaurant menu screen", () => {
  it("a live menu: says yes and offers to view it", async () => {
    menus = [{ status: "published", item_count: 12 }];
    open();
    expect(await screen.findByText("On Menuply: yes, 12 items")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View menu ↗" }).getAttribute("href")).toBe("/public/restaurants/5/menu");
    expect(screen.queryByRole("button", { name: "Capture it from online" })).toBeNull();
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
    open();
    expect(await screen.findByText("A menu is waiting for you: 1 items")).toBeTruthy();
    const send = () => screen.getByRole("button", { name: "Send to CK" });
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
    unresolved = [{ id: "x", name: "Junk" }, { id: "y", name: "Scrambled combo", price: 19 }];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Open https://example.com/menu" }));
    const send = () => screen.getByRole("button", { name: "Send to CK" });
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
    verdict = "FAIL";
    open();
    expect(await screen.findByText("This menu can't be sent: it was read too badly.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Send to CK" })).toBeNull();
  });

  it("knows what is waiting and what was sent", () => {
    expect(menuWaiting([{ status: "completed", apply_result: { held_for_ck: true } }]).sent).toBeTruthy();
    expect(menuWaiting([{ status: "cancelled", research_report: waiting.research_report }]).job).toBeNull();
    expect(menuWaiting([{ status: "awaiting_confirmation", research_report: { quality: {}, menu_candidates: [] } }]).emptyRead).toBe(true);
    expect(menuWaiting([waiting]).job).toBe(waiting);
  });
});
