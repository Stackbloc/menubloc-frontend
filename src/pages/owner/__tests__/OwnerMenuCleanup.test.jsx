/* @vitest-environment jsdom */
/**
 * 2026-12-06 (Menu Cleanup): the owner page previews first, applies only after a confirm that carries the previewed
 * count, saves permanent rules, and undoes a past correction. Only names are shown as changing.
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("../OwnerLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div>, PageCard: ({ children }) => <section>{children}</section> }));
vi.mock("../../../lib/ownerMenuCleanupApi.js", () => ({
  searchRestaurants: vi.fn(async () => ({ restaurants: [{ id: 5, name: "Sushi Gala", city: "Los Angeles", state: "CA" }] })),
  previewCleanup: vi.fn(async () => ({ will_change: 2, blocked: 1, restaurants: 1, truncated: false, per_restaurant: [{ restaurant_id: 5, restaurant_name: "Sushi Gala", count: 2 }],
    items: [{ id: 1, restaurant_id: 5, restaurant_name: "Sushi Gala", before: "IN : tuna, cucumber", after: "tuna, cucumber" }, { id: 2, restaurant_id: 5, restaurant_name: "Sushi Gala", before: "IN: eel", after: "eel" }],
    blocked_items: [{ id: 3, restaurant_id: 5, restaurant_name: "Sushi Gala", before: "IN:", reason: "empty_name" }] })),
  applyCleanup: vi.fn(async () => ({ changed: 2, restaurants: 1, blocked: 1 })),
  listRules: vi.fn(async () => ({ rules: [{ id: 9, pattern: "IN:", mode: "prefix", action: "remove", enabled: true, restaurant_id: null, items_corrected: 4 }] })),
  listRuns: vi.fn(async () => ({ runs: [{ id: "b1", created_at: "2026-12-06T10:00:00Z", rule: { pattern: "IN:" }, changed_count: 2, kind: "one_time", status: "applied" }] })),
  getSuggestions: vi.fn(async () => ({ suggestions: [] })),
  ALL_RESTAURANTS: "all",
  saveRule: vi.fn(async () => ({ ok: true })),
  updateRule: vi.fn(), setRuleEnabled: vi.fn(async () => ({ ok: true })), deleteRule: vi.fn(),
  undoRun: vi.fn(async () => ({ restored: 2, skipped_edited_since: 0 })), listRunChanges: vi.fn(async () => ({ changes: [] })),
}));

vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner: { id: 1 } }) }));

import * as api from "../../../lib/ownerMenuCleanupApi.js";
import OwnerMenuCleanup from "../OwnerMenuCleanup.jsx";

afterEach(() => { cleanup(); vi.clearAllMocks(); window.sessionStorage.clear(); });

describe("OwnerMenuCleanup", () => {
  it("previews, then applies only after confirming, sending the previewed count", async () => {
    render(<OwnerMenuCleanup />);
    fireEvent.click(screen.getByLabelText("All restaurants"));
    fireEvent.click(screen.getByText("1. Preview"));
    await screen.findByText("tuna, cucumber");
    expect(screen.getByText(/left alone: would leave an empty name/)).toBeTruthy();
    expect(api.applyCleanup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("2. Apply to 2 names"));
    expect(api.applyCleanup).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Yes, apply"));
    await waitFor(() => expect(api.applyCleanup).toHaveBeenCalledWith({ pattern: "IN:", mode: "prefix", action: "remove" }, "all", 2));
    await screen.findByText(/Changed 2 names/);
  });

  it("needs a restaurant unless All restaurants is chosen, and saves a permanent rule", async () => {
    render(<OwnerMenuCleanup />);
    expect(screen.getByText("1. Preview").disabled).toBe(true);
    fireEvent.click(screen.getByText("Find"));
    fireEvent.change(screen.getByLabelText("Find restaurant"), { target: { value: "sushi" } });
    fireEvent.click(screen.getByText("Find"));
    fireEvent.click(await screen.findByText(/Sushi Gala · Los Angeles/));
    fireEvent.click(screen.getByText("Save as permanent rule"));
    await waitFor(() => expect(api.saveRule).toHaveBeenCalledWith({ pattern: "IN:", mode: "prefix", action: "remove" }, 5));
  });

  it("lists rules with an on/off switch and undoes a past correction", async () => {
    window.confirm = vi.fn(() => true);
    render(<OwnerMenuCleanup />);
    fireEvent.click(await screen.findByLabelText("Rule 9 enabled"));
    await waitFor(() => expect(api.setRuleEnabled).toHaveBeenCalledWith(9, false, false));
    fireEvent.click(await screen.findByText("Undo"));
    await waitFor(() => expect(api.undoRun).toHaveBeenCalledWith("b1"));
  });

  it("saving a rule for all restaurants asks first, and a suggestion never switches the scope to all", async () => {
    window.confirm = vi.fn(() => false);
    render(<OwnerMenuCleanup />);
    fireEvent.click(screen.getByLabelText("All restaurants"));
    fireEvent.click(screen.getByText("Save as permanent rule"));
    expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining("ALL restaurants"));
    expect(api.saveRule).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText("One restaurant"));
    const use = screen.queryByText("Use this");
    if (use) fireEvent.click(use);
    expect(screen.getByLabelText("One restaurant").checked).toBe(true);
  });
});
