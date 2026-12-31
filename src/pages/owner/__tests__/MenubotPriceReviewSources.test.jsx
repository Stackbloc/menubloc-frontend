// 2026-12-31 (Andre, KFC price review): sources must be visible, and a market-wide price update the server
// refuses must not be offered.
// @vitest-environment jsdom
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

let research;
let preview;
let evidence;
const fetched = [];
let status;
let applyResult;
let saved;
let answered;
vi.mock("../../../lib/ownerApi.js", () => ({
  getKnowledgeBotJob: vi.fn(async () => ({
    job: { id: "j1", status: status || "awaiting_approval", apply_result: applyResult, restaurant_id: 1121, target_name: "KFC", target_type: "restaurant",
      scope: { update_mode: "prices", price_scope: "los-angeles" }, research_report: research, preview_plan: preview },
    evidence,
  })),
  getKnowledgeBotVerification: vi.fn(async () => { throw new Error("This menu has no quality report."); }),
  fetchKnowledgeBotSource: vi.fn(async (_job, sha) => { fetched.push(sha); return new Blob(["Tender 2.69"], { type: "text/plain" }); }),
  listKnowledgeBotClusters: vi.fn(async () => ({ clusters: [] })),
  getKnowledgeBotPriceDishes: vi.fn(async () => ({ dishes: [{ id: 1, name: "Tender", price: 2.5 }, { id: 2, name: "Bowl", price: 3 }] })),
  saveKnowledgeBotPriceLines: vi.fn(async (_job, lines) => { saved = lines; }),
  resolveKnowledgeBotPriceHold: vi.fn(async (...args) => { answered = args; }),
  verifyKnowledgeBotJob: vi.fn(), applyKnowledgeBotJob: vi.fn(), createKnowledgeBotJob: vi.fn(), findKnowledgeBotMenu: vi.fn(),
  lookupKnowledgeBotRestaurant: vi.fn(), saveKnowledgeBotMenuItems: vi.fn(), updateKnowledgeBotJob: vi.fn(),
  uploadKnowledgeBotEvidence: vi.fn(), rejectKnowledgeBotJob: vi.fn(), reprocessKnowledgeBotSource: vi.fn(),
}));
vi.mock("../OwnerLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div>, OWNER_COLORS: {}, PageCard: ({ children }) => <div>{children}</div> }));
vi.mock("../OwnerBrandStorePicker.jsx", () => ({ default: () => null }));
vi.mock("../MenusTabs.jsx", () => ({ default: () => null }));
vi.mock("../MenuRestorePanel.jsx", () => ({ default: () => null }));
vi.mock("../OwnerRestaurantContextHeader.jsx", () => ({ useActiveRestaurant: () => null }));
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ operator: null }) }));

import OwnerKnowledgeBot from "../OwnerKnowledgeBot.jsx";

afterEach(cleanup);

const open = () => render(<MemoryRouter initialEntries={["/owner/menubot?job=j1"]}><OwnerKnowledgeBot /></MemoryRouter>);
const file = (name, sha) => ({ file_name: name, mime_type: "image/png", parsed_summary: sha ? { archive: { original: { sha256: sha } } } : {} });
const marketPlan = { target: "market_overrides", changes: [], not_on_menu: [], ambiguous: [], unchanged_count: 0, store_count: 14, store_writes: 0, market_name: "Los Angeles area", stores: [] };

describe("Menubot price review", () => {
  it("does not offer the market-wide update the server refuses", async () => {
    research = { quality: { verdict: "PASS" }, menu_candidates: [], chain_store: { chain_name: "KFC", message: "0 dish prices will be set on all 14 stores." } };
    preview = { price_update: marketPlan, requires_confirmation: true };
    evidence = [];
    open();
    await screen.findByText(/can't set prices for a whole market/);
    expect(screen.queryByText(/will be set on all 14 stores/, { ignore: "pre" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Update prices on/ })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Back to sources" }));
    expect(screen.queryByText(/Which stores/)).toBeNull();
  });

  it("opens a saved source on the sources step and names the files with no saved copy", async () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    research = { quality: { verdict: "PASS" }, source_evidence: ["abc"], menu_candidates: [] };
    preview = { price_update: marketPlan };
    evidence = [file("menu-1.png", "abc"), file("menu-2.png")];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Back to sources" }));
    fireEvent.click(screen.getByRole("tab", { name: "menu-1.png" }));
    expect(await screen.findByText("Tender 2.69")).toBeTruthy();
    expect(fetched).toEqual(["abc"]);
    expect(screen.getByText(/No saved copy to show for 1 file: menu-2.png/)).toBeTruthy();
  });

  it("says why an old read has no source to show", async () => {
    research = { menu_candidates: [] };
    preview = { price_update: marketPlan };
    evidence = [file("old.png")];
    open();
    await screen.findByText(/read before Menubot kept copies of its sources/);
    expect(screen.getByText(/No saved copy to show for 1 file: old.png/)).toBeTruthy();
  });
});

describe("Menubot price proposals", () => {
  const storePlan = { target: "store_overrides", changes: [{ id: 1, name: "Tender", before: 2.5, after: 2.69, source_name: "Tender" }], not_on_menu: [{ name: "Ol m", price: 7 }], ambiguous: [], unchanged_count: 0 };

  it("corrects a misread line and saves which menu item it is", async () => {
    research = { price_update: storePlan, menu_candidates: [] };
    preview = { price_update: storePlan };
    evidence = [];
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Correct lines" }));
    await screen.findAllByRole("option", { name: /Bowl/ });
    fireEvent.change(screen.getByLabelText("Menu item for Ol m"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save corrections" }));
    await screen.findByRole("button", { name: "Correct lines" });
    expect(saved).toEqual([
      { id: 1, after: "2.69", source_name: "Tender", picked: false },
      { id: 2, after: "7", source_name: "Ol m", picked: true },
    ]);
  });

  it("shows CK's answer per price and lets a held one be approved", async () => {
    research = { price_update: storePlan, menu_candidates: [] };
    preview = { price_update: storePlan };
    evidence = [];
    status = "completed";
    applyResult = { price_ck: { lines: [
      { id: 1, name: "Tender", before: 2.5, after: 2.69, status: "accepted" },
      { id: 2, name: "Bowl", before: 3, after: 7, status: "held", hold_id: 9, can_approve: true, reason: "The price moves more than 50%." },
    ] } };
    open();
    await screen.findByText(/CK updated 1 of 2 prices, held 1/);
    expect(screen.getByText("The price moves more than 50%.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Approve $7.00" }));
    await vi.waitFor(() => expect(answered).toEqual(["j1", 9, "approve"]));
  });
});
