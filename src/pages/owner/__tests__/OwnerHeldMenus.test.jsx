import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ owner: { id: 1 } }) }));
vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>,
  PageCard: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <div>{children}</div>,
}));
const api = vi.hoisted(() => ({ getHeldMenus: vi.fn(), getHeldMenu: vi.fn(), resolveHeldMenu: vi.fn() }));
vi.mock("../../../lib/ownerHeldMenusApi.js", () => api);

import OwnerHeldMenus from "../OwnerHeldMenus.jsx";

const reasons = [{ code: "menu_review", message: "Held for CK review." }];
const restaurant = { id: 1841, name: "Gogobop", address: "929 West Jefferson Boulevard", city: "Los Angeles" };

describe("Held menus", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("opens the menu from the email link and publishes only after confirming", async () => {
    api.getHeldMenus.mockResolvedValue({ menus: [{ hold_id: 7, restaurant, reasons }] });
    api.getHeldMenu.mockResolvedValue({ menu: { hold_id: 7, restaurant, reasons, photos: [], items: [{ name: "Bibimbap", price: 12 }] } });
    api.resolveHeldMenu.mockResolvedValue({ menu: { ck_status: "accepted", applied: { inserted_items: 1 } } });
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);

    render(<MemoryRouter initialEntries={["/owner/held-menus?hold=7&restaurant=1841"]}><OwnerHeldMenus /></MemoryRouter>);
    const approve = await screen.findByRole("button", { name: "Approve and publish" });
    expect(screen.getByText("Bibimbap")).toBeTruthy();

    fireEvent.click(approve);
    expect(api.resolveHeldMenu).not.toHaveBeenCalled();
    fireEvent.click(approve);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Published 1 dishes."));
    expect(api.resolveHeldMenu).toHaveBeenCalledWith(7, "approve", null);
    expect(confirm).toHaveBeenCalledTimes(2);
  });
});
