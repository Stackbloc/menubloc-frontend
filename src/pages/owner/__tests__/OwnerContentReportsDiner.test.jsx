/** Diner profile reports appear on Owner → Reports and are resolved through their own address. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  resolve: vi.fn(async () => ({ ok: true })),
}));
vi.mock("../../../lib/ownerContentReportsApi.js", () => ({
  getOwnerContentReports: api.get,
  resolveOwnerContentReport: api.resolve,
}));
vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <p>{children}</p>,
  PageCard: ({ children }) => <div>{children}</div>,
}));
vi.mock("../OwnerWallReview.jsx", () => ({ default: () => null }));
vi.mock("../OwnerWallBricks.jsx", () => ({ default: () => null }));
vi.mock("../OwnerWallHouseBrick.jsx", () => ({ default: () => null }));
vi.mock("../OwnerCkAppeals.jsx", () => ({ default: () => null }));
vi.mock("../OwnerScreenings.jsx", () => ({ default: () => null }));
vi.mock("../OwnerRestrictedEvidence.jsx", () => ({ default: () => null }));

import OwnerContentReports from "../OwnerContentReports.jsx";

const base = { status: "open", reporter_user_id: 2, reporter_name: "b", created_at: "2026-12-26T00:00:00Z", reports_on_clip: 1 };
afterEach(cleanup);

describe("Owner Reports: diner reports", () => {
  it("lists a diner report beside a post report with the same id, and dismisses the right one", async () => {
    api.get.mockResolvedValue({
      reports: [
        { ...base, id: 5, content_kind: "ate", content_id: 9, poster_user_id: 3, reason_label: "Not food / spam", can_remove: true },
        { ...base, id: 5, source: "diner", content_kind: "diner", content_id: 7, poster_user_id: 7, poster_name: "e", reason_label: "Child safety or sexual content involving a child", can_remove: false, can_disable: true },
      ],
    });
    render(<OwnerContentReports />);
    await screen.findByText(/Reported diner: e/);
    // One "Child safety" button only: the post's. A profile has no file to preserve.
    expect(screen.getAllByRole("button", { name: "Child safety" })).toHaveLength(1);
    expect(screen.queryByText(/Clip Manager/)).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: "Dismiss" })[1]);
    await waitFor(() => expect(api.resolve).toHaveBeenCalledWith(5, "dismiss", "diner"));
  });
});
