/** Restricted records: nothing loads until asked; hold needs a reason; destroy only when allowed. */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), act: vi.fn(async () => ({ ok: true })) }));
vi.mock("../../../lib/ownerContentReportsApi.js", () => ({ getRestrictedRecords: api.get, actOnRestrictedRecord: api.act }));
vi.mock("../OwnerLayout.jsx", () => ({ PageCard: ({ children }) => <div>{children}</div> }));

import OwnerRestrictedEvidence from "../OwnerRestrictedEvidence.jsx";

const base = { media_kind: "image", user_id: 7, created_at: "2024-01-01T00:00:00Z", reported_at: "2024-01-02T00:00:00Z", report_number: "T-1", preserve_until: "2025-01-02T00:00:00Z" };
const rows = [{ ...base, id: 1 }, { ...base, id: 2, legal_hold_at: "2025-02-01T00:00:00Z", legal_hold_reason: "court order" }];
const open = async (extra) => {
  api.get.mockResolvedValue({ items: rows, ...extra });
  render(<OwnerRestrictedEvidence />);
  expect(api.get).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Show" }));
  await screen.findByTestId("restricted-1");
};
beforeEach(() => vi.clearAllMocks());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Owner restricted records", () => {
  it("offers no destroy button while disposal is off", async () => {
    await open({ disposal_enabled: false });
    expect(screen.queryByRole("button", { name: "Destroy permanently" })).toBeNull();
  });

  it("never offers destroy on a held record, and asks before destroying", async () => {
    await open({ disposal_enabled: true });
    expect(screen.getAllByRole("button", { name: "Destroy permanently" })).toHaveLength(1);
    vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(screen.getByRole("button", { name: "Destroy permanently" }));
    expect(api.act).not.toHaveBeenCalled();
  });

  it("places a hold only with a reason", async () => {
    await open({});
    const prompt = vi.spyOn(window, "prompt").mockReturnValue("");
    fireEvent.click(screen.getByRole("button", { name: "Place legal hold" }));
    expect(api.act).not.toHaveBeenCalled();
    prompt.mockReturnValue("police request");
    fireEvent.click(screen.getByRole("button", { name: "Place legal hold" }));
    await waitFor(() => expect(api.act).toHaveBeenCalledWith(1, "hold", { reason: "police request" }));
  });
});
