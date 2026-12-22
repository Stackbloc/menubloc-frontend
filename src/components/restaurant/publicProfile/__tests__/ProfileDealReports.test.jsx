/* @vitest-environment jsdom */
/**
 * 2026-11-28 (Andre): diner deal reports show on the restaurant profile (under the restaurant's deals),
 * play muted, and say "Confirmed by restaurant" once the restaurant edited them. Empty → hidden.
 */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

let mockRows = [];
const mockGet = vi.fn(async () => ({ ok: true, deal_reports: mockRows }));
vi.mock("../../../../lib/api.js", () => ({ apiGet: (...a) => mockGet(...a) }));
vi.mock("../../../../lib/consumerApi.js", () => ({ resolveConsumerMediaUrl: (u) => u }));

import ProfileDealReports from "../ProfileDealReports.jsx";

async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

afterEach(() => {
  cleanup();
  mockGet.mockClear();
});

describe("Profile: Reported by diners", () => {
  it("lists showing reports with terms + labels; tap plays the clip (starts muted; the viewer can turn sound on)", async () => {
    mockRows = [
      {
        deal_report_id: 7, video_url: "https://cdn.test/a.mp4", dish_name: "Caesar Salad", description: "Student special",
        reported_price_cents: 999, deal_type_label: "BOGO", ends_on: "2026-12-05", reported_at: "2026-11-27T18:00:00Z",
        label: "User Reported", disclaimer: "Subject to restaurant confirmation",
      },
      {
        deal_report_id: 8, video_url: "https://cdn.test/b.mp4", dish_name: "Tacos", reported_at: "2026-11-28T18:00:00Z",
        label: "User Reported", disclaimer: "Confirmed by restaurant", confirmed_by_restaurant: true,
      },
    ];
    render(<ProfileDealReports restaurantId={78946} />);
    await settle();
    expect(mockGet).toHaveBeenCalledWith("/deals/reports?restaurant_id=78946");
    expect(screen.getByText("Reported by diners")).toBeTruthy();
    expect(screen.getAllByTestId("profile-deal-report-terms")[0].textContent).toBe("$9.99 · BOGO · Until Dec 5");
    const labels = screen.getAllByTestId("profile-deal-report-label").map((n) => n.textContent);
    expect(labels[0]).toMatch(/^User Reported · Subject to restaurant confirmation · Reported Nov 2[78]$/);
    expect(labels[1]).toMatch(/^User Reported · Confirmed by restaurant/);
    fireEvent.click(screen.getByTestId("profile-deal-report-7"));
    const video = screen.getByTestId("profile-deal-report-player").querySelector("video");
    expect(video.muted).toBe(true);
    // Since 2026-12-04 (Andre): clips play with sound; they only start muted so autoplay is allowed.
    video.muted = false;
    fireEvent(video, new Event("volumechange"));
    expect(video.muted).toBe(false);
  });

  it("no reports: the section is hidden", async () => {
    mockRows = [];
    const { container } = render(<ProfileDealReports restaurantId={1} />);
    await settle();
    expect(container.innerHTML).toBe("");
  });
});
