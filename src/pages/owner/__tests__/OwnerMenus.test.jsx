import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>,
  PageCard: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <div>{children}</div>,
}));
const menus = vi.hoisted(() => ({ getMenus: vi.fn(), getEditableMenu: vi.fn(), resubmitMenu: vi.fn(), rejectMenu: vi.fn() }));
const held = vi.hoisted(() => ({ getHeldMenus: vi.fn(), getHeldMenu: vi.fn(), resolveHeldMenu: vi.fn() }));
const verify = vi.hoisted(() => ({ getHeldForVerification: vi.fn(), getHeldSubmission: vi.fn(), verifyHeldSubmission: vi.fn() }));
const uploads = vi.hoisted(() => ({ getOwnerMenuUploads: vi.fn(() => Promise.resolve({ uploads: [], total: 0 })) }));
const picked = vi.hoisted(() => ({ only: null, showAll: () => {} }));
vi.mock("../../../lib/ownerApi.js", () => uploads);
vi.mock("../useFilterRestaurant.js", () => ({ useFilterRestaurant: () => picked }));
vi.mock("../OwnerRestaurantContextHeader.jsx", () => ({ useActiveRestaurant: () => ({ id: 1841 }) }));
vi.mock("../../../lib/ownerMenusApi.js", () => menus);
vi.mock("../../../lib/ownerHeldMenusApi.js", () => held);
vi.mock("../../../lib/ownerMenuVerificationApi.js", () => verify);

import OwnerMenus from "../OwnerMenus.jsx";

const restaurant = { id: 1841, name: "Gogobop", city: "Los Angeles" };
const at = (path) => render(<MemoryRouter initialEntries={[path]}><OwnerMenus /></MemoryRouter>);

describe("Owner Menus", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); });

  it("lists held lines beside whole menus, and only the selected restaurant's", async () => {
    menus.getMenus.mockResolvedValue({ menus: [{ src: "upload", id: "b", status: "waiting_verification", restaurant: { id: 2, name: "Burger Barn" }, item_count: 12, source: "Menubot" }] });
    uploads.getOwnerMenuUploads.mockResolvedValueOnce({ total: 2, uploads: [
      { id: "u1", restaurant_id: 1841, restaurant_name: "Gogobop", human_review_items: 3 },
      { id: "u2", restaurant_id: 2, restaurant_name: "Burger Barn", human_review_items: 1 },
    ] });
    picked.only = { id: 1841, name: "Gogobop" };
    at("/owner/menus");
    const link = await screen.findByRole("link", { name: /3 lines held back/ });
    expect(link.getAttribute("href")).toBe("/owner/menu-manager/uploads/u1/review-items");
    expect(screen.queryByText("Burger Barn")).toBeNull();
    expect(uploads.getOwnerMenuUploads).toHaveBeenCalledWith({ status: "needs_review", page: 1 });
    picked.only = null;
  });

  it("lists held and to-check menus together; rejecting a held one needs a reason", async () => {
    menus.getMenus.mockResolvedValue({ menus: [
      { src: "capture", id: "a", status: "held", hold_id: 7, restaurant, item_count: 3, source: "Diner camera", reason: "Held for CK review." },
      { src: "upload", id: "b", status: "waiting_verification", restaurant: { id: 2, name: "Burger Barn" }, item_count: 12, source: "Menubot" },
    ] });
    held.getHeldMenu.mockResolvedValue({ menu: { hold_id: 7, restaurant, reasons: [{ code: "menu_review", message: "Held for CK review." }], items: [{ name: "Bibimbap" }] } });
    held.resolveHeldMenu.mockResolvedValue({ menu: { ck_status: "rejected" } });
    vi.spyOn(window, "confirm").mockReturnValue(true);

    at("/owner/menus");
    expect(await screen.findByText("Burger Barn")).toBeTruthy();
    fireEvent.click(screen.getByText("Gogobop"));
    fireEvent.click(await screen.findByRole("button", { name: "Reject" }));
    expect(held.resolveHeldMenu).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Reason, if rejecting"), { target: { value: "Garbled photo" } });
    fireEvent.click(screen.getByRole("button", { name: "Reject" }));
    await waitFor(() => expect(held.resolveHeldMenu).toHaveBeenCalledWith(7, "withdrawn", null, "Garbled photo"));
  });

  it("rejects a menu waiting to be checked, only with a reason", async () => {
    menus.getMenus.mockResolvedValue({ menus: [{ src: "upload", id: "b", status: "waiting_verification", restaurant, item_count: 1, source: "Menubot" }] });
    verify.getHeldSubmission.mockResolvedValue({ src: "upload", id: "b", restaurant: { restaurant_name: "Gogobop" }, items: [{ name: "Bibimbap" }] });
    menus.rejectMenu.mockResolvedValue({ results: [{ ck_status: "rejected" }] });

    at("/owner/menus");
    fireEvent.click(await screen.findByText("Gogobop"));
    const reject = await screen.findByRole("button", { name: "Reject" });
    expect(reject.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Reason for rejecting"), { target: { value: "Wrong prices" } });
    fireEvent.click(reject);
    await waitFor(() => expect(menus.rejectMenu).toHaveBeenCalledWith("upload", "b", "Wrong prices"));
    expect((await screen.findByRole("status")).textContent).toContain("Nothing was published");
  });

  it("logs results with the reason and lets a rejected menu be fixed and sent again", async () => {
    menus.getMenus.mockResolvedValue({ menus: [
      { src: "upload", id: "r", status: "rejected", restaurant, item_count: 1, source: "Upload", reason: "No dishes found.", can_edit: true, decided_at: "2026-12-20T10:00:00Z" },
    ] });
    menus.getEditableMenu.mockResolvedValue({ menu: { restaurant, reason: "No dishes found.", can_edit: true, lines: [{ index: 0, name: "Bibimbop", price: 12, section: "", description: "" }] } });
    menus.resubmitMenu.mockResolvedValue({ ok: true });

    at("/owner/menus?tab=log");
    expect(await screen.findByText("No dishes found.")).toBeTruthy();
    fireEvent.click(screen.getByRole("link", { name: "Edit" }));
    fireEvent.change(await screen.findByLabelText("Dish, line 1"), { target: { value: "Bibimbap" } });
    fireEvent.click(screen.getByRole("button", { name: "Send to CK again" }));
    await waitFor(() => expect(menus.resubmitMenu).toHaveBeenCalledWith("upload", "r", [{ index: 0, name: "Bibimbap", price: 12, section: "", description: "" }]));
    expect((await screen.findByRole("status")).textContent).toContain("not live yet");
  });
});
