/* @vitest-environment jsdom */
/**
 * 2026-11-28 (Andre: "restaurant can modify data structure and delete video"): the Diner reports section
 * edits a report's details (only what changed is sent) and removes a report (the report only; the diner's
 * clip stays their post). Same section on Menuply staff's Restaurant Manager and the restaurant's own Deals.
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

vi.mock("../../../lib/ownerApi.js", async (importOriginal) => ({
  ...(await importOriginal()),
  editOwnerDealReport: vi.fn(),
  extendOwnerDealReport: vi.fn(),
  linkOwnerDealReportDish: vi.fn(),
  linkOwnerDealReportRestaurant: vi.fn(),
  listOwnerDealReports: vi.fn(),
  listOwnerUnlistedDealReports: vi.fn(),
  removeOwnerDealReport: vi.fn(),
  respondOwnerDealReport: vi.fn(),
}));

import OwnerDealReportsSection from "../OwnerDealReportsSection.jsx";
import { dealReportEditBody, dealReportEditStart } from "../../../lib/dealReportOwnerEdit.js";

const REPORT = {
  deal_report_id: 41, status: "showing", showing: true, show_until: "2026-12-10T00:00:00Z", reported_at: "2026-11-27T18:00:00Z",
  dish_name: "Taco plate", menu_item_id: null, dish_listed: false, description: "2 for 1",
  reported_price_cents: 999, deal_type: "bogo", deal_type_label: "BOGO", ends_on: null, owner_response: "none",
};
const MENU = { source: "public", items: [{ id: 501, name: "Al pastor tacos" }] };

function fakeApi(rows = [REPORT]) {
  return {
    list: vi.fn(async () => ({ deal_reports: rows })),
    extend: vi.fn(async () => ({ ok: true })),
    respond: vi.fn(async () => ({ ok: true })),
    edit: vi.fn(async () => ({ ok: true })),
    remove: vi.fn(async () => ({ ok: true })),
  };
}

async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Diner reports: edit details + remove", () => {
  it("edit body: only what changed; picking a menu dish sends its id + source; blank clears", () => {
    const start = dealReportEditStart(REPORT);
    expect(start).toMatchObject({ dishName: "Taco plate", price: "9.99", dealType: "bogo", details: "2 for 1" });
    expect(dealReportEditBody(start, start)).toEqual({});
    expect(dealReportEditBody(start, { ...start, menuItemId: "501", price: "10.50", dealType: "", endsOn: "2026-12-05" })).toEqual({
      menu_item_id: 501, linked_items_source: "public", reported_price_cents: 1050, deal_type: null, ends_on: "2026-12-05",
    });
    expect(dealReportEditBody(start, { ...start, price: "", details: "" })).toEqual({ reported_price_cents: null, description: null });
  });

  it("restaurant edits the details → sends the change, says Confirmed by restaurant", async () => {
    const api = fakeApi();
    render(<OwnerDealReportsSection restaurantId={9} menu={MENU} api={api} onCreateDeal={() => {}} />);
    await settle();
    expect(screen.getByTestId("owner-deal-report-terms").textContent).toBe("$9.99 · BOGO");
    fireEvent.click(screen.getByTestId("owner-deal-report-edit"));
    expect(screen.getByTestId("owner-deal-report-edit-save").disabled).toBe(true);
    fireEvent.change(screen.getByTestId("owner-deal-report-edit-dish"), { target: { value: "501" } });
    fireEvent.change(screen.getByTestId("owner-deal-report-edit-price"), { target: { value: "nine" } });
    expect(screen.getByTestId("owner-deal-report-edit-save").disabled).toBe(true);
    fireEvent.change(screen.getByTestId("owner-deal-report-edit-price"), { target: { value: "8.50" } });
    fireEvent.change(screen.getByTestId("owner-deal-report-edit-details"), { target: { value: "Tuesdays only" } });
    await act(async () => {
      fireEvent.click(screen.getByTestId("owner-deal-report-edit-save"));
    });
    await settle();
    expect(api.edit).toHaveBeenCalledWith(41, {
      menu_item_id: 501, linked_items_source: "public", reported_price_cents: 850, description: "Tuesdays only",
    });
    expect(screen.getByText(/^Saved\. The report now reads/)).toBeTruthy();
    expect(screen.queryByTestId("owner-deal-report-edit-form")).toBeNull();
  });

  it("Remove report asks first, then removes the report only", async () => {
    const api = fakeApi();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<OwnerDealReportsSection restaurantId={9} menu={MENU} api={api} onCreateDeal={() => {}} />);
    await settle();
    fireEvent.click(screen.getByTestId("owner-deal-report-remove"));
    expect(api.remove).not.toHaveBeenCalled();
    expect(confirm.mock.calls[0][0]).toMatch(/The diner's clip stays their post/);
    await act(async () => {
      fireEvent.click(screen.getByTestId("owner-deal-report-remove"));
    });
    await settle();
    expect(api.remove).toHaveBeenCalledWith(41);
    expect(screen.getByText(/Report removed from Deals and your profile/)).toBeTruthy();
  });

  it("restaurant's own page: no Unlisted list, no dish link row (dish changes go through Edit details)", async () => {
    const api = fakeApi();
    render(<OwnerDealReportsSection restaurantId={9} menu={MENU} api={api} onCreateDeal={() => {}} />);
    await settle();
    expect(screen.queryByTestId("owner-deal-report-link-dish")).toBeNull();
    expect(screen.queryByTestId("owner-deal-reports-unlisted")).toBeNull();
  });
});
