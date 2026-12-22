import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../OperatorLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div> }));
const ctx = vi.hoisted(() => ({ selectedRestaurant: { id: 77 } }));
vi.mock("../../../context/OperatorContext.jsx", () => ({ useOperator: () => ctx }));
const api = vi.hoisted(() => ({ listHeldForRestaurant: vi.fn(), getHeldForRestaurant: vi.fn(), verifyHeldForRestaurant: vi.fn() }));
vi.mock("../../../lib/operatorMenuVerificationApi.js", () => api);

import OperatorMenuVerification from "../OperatorMenuVerification.jsx";

describe("Operator menus to verify", () => {
  afterEach(() => { cleanup(); vi.clearAllMocks(); ctx.selectedRestaurant = { id: 77 }; });

  it("lists this restaurant's waiting submissions, shows the pages, and verifies one after the statement", async () => {
    api.listHeldForRestaurant.mockResolvedValue({ menus: [
      { src: "capture", id: "9", ck_status: "awaiting_ck", awaiting_verification: "true", item_count: 2 },
      { src: "upload", id: "3", ck_status: "held", awaiting_verification: null, item_count: 1 },
    ] });
    api.getHeldForRestaurant.mockResolvedValue({ src: "capture", id: "9", public_restaurant_id: 77, items: [{ name: "Soup", price: 6 }], source_pages: [{ image_url: "https://x.test/p.jpg" }] });
    api.verifyHeldForRestaurant.mockResolvedValue({ ok: true, results: [{ status: "decided", ck_status: "accepted" }] });

    render(<OperatorMenuVerification />);
    fireEvent.click(await screen.findByText(/Diner capture/));
    expect(api.listHeldForRestaurant).toHaveBeenCalledWith(77);
    expect(screen.queryByText(/Owner \/ operator upload/)).toBeNull(); // only what awaits verification
    const button = await screen.findByRole("button", { name: "Verify and publish" });
    expect(button.disabled).toBe(true);
    expect(screen.getByAltText("Original page 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Verified and published."));
    expect(api.verifyHeldForRestaurant).toHaveBeenCalledWith("capture", "9");
  });

  it("shows the server's refusal when the operator has no access, and asks for a restaurant when none is selected", async () => {
    api.listHeldForRestaurant.mockRejectedValue(Object.assign(new Error("Access denied to this restaurant"), { status: 403 }));
    render(<OperatorMenuVerification />);
    await waitFor(() => expect(screen.getByRole("alert")).toBeTruthy());
    cleanup();
    ctx.selectedRestaurant = null;
    render(<OperatorMenuVerification />);
    expect(screen.getByText(/Select a restaurant/)).toBeTruthy();
  });
});
