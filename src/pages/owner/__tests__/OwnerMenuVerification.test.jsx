import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>,
  PageCard: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <div>{children}</div>,
}));
const api = vi.hoisted(() => ({ getHeldForVerification: vi.fn(), getHeldSubmission: vi.fn(), verifyHeldSubmission: vi.fn() }));
vi.mock("../../../lib/ownerMenuVerificationApi.js", () => api);

import OwnerMenuVerification, { awaitingVerification, outcomeText } from "../OwnerMenuVerification.jsx";

const recent = [
  { src: "capture", id: "9", ck_status: "awaiting_ck", awaiting_verification: "true", restaurant_name: "Gogobop", item_count: 1 },
  { src: "upload", id: "4", ck_status: "awaiting_ck", awaiting_verification: null, restaurant_name: "Not yet read", item_count: 2 },
  { src: "upload", id: "5", ck_status: "accepted", awaiting_verification: "true", restaurant_name: "Done", item_count: 2 },
];

describe("Menus to verify", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); });

  it("lists only accepted-by-CK menus that wait for verification", () => {
    expect(awaitingVerification({ recent }).map((m) => m.id)).toEqual(["9"]);
    expect(outcomeText({ results: [{ status: "skipped", reason: "awaiting_verification" }] })).toMatch(/still needs verification/);
    expect(outcomeText({ results: [{ status: "decided", ck_status: "held" }] })).toMatch(/holding this menu/);
    expect(outcomeText({ results: [{ status: "decided", ck_status: "rejected" }] })).toMatch(/rejected/);
  });

  it("verifies one menu only after the statement is ticked", async () => {
    api.getHeldForVerification.mockResolvedValue({ recent });
    api.getHeldSubmission.mockResolvedValue({ src: "capture", id: "9", public_restaurant_id: 77, restaurant: { restaurant_name: "Gogobop" }, items: [{ name: "Bibimbap", price: 12 }], source_pages: [{ image_url: "https://x.test/p1.jpg" }] });
    api.verifyHeldSubmission.mockResolvedValue({ ok: true, results: [{ status: "decided", ck_status: "accepted" }] });

    render(<MemoryRouter><OwnerMenuVerification /></MemoryRouter>);
    fireEvent.click(await screen.findByText(/Gogobop/));
    const button = await screen.findByRole("button", { name: "Verify and publish" });
    expect(button.disabled).toBe(true);
    expect(screen.getByAltText("Original page 1")).toBeTruthy();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Verified and published."));
    expect(api.verifyHeldSubmission).toHaveBeenCalledTimes(1);
    expect(api.verifyHeldSubmission).toHaveBeenCalledWith("capture", "9");
  });
});
