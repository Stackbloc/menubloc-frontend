/* @vitest-environment jsdom */
/**
 * Report a Deal sheet (plan 78, Andre 2026-11-28; video upload contract approved 2026-11-28).
 * Its own screen: Record Deal (20 s shown, 25 s max) → Tag Details → Post Deal. The clip posts with
 * postFeedAteVideo (unchanged); the report is sent after, with the new post's id, and never undoes it.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

const mockPostAte = vi.fn(async () => ({ id: 905 }));
const mockApiPost = vi.fn(async () => ({ ok: true, deal_report: { deal_report_id: 9 } }));
let mockSeconds = 12;
let mockSignedIn = true;
vi.mock("../../../../lib/api.js", () => ({ apiPost: (...args) => mockApiPost(...args), apiGet: vi.fn() }));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: mockSignedIn }) }));
vi.mock("../../../../lib/nativeVideoCapture.js", () => ({ normalizeNativeVideoFile: async (f) => f }));
vi.mock("../../../../lib/discoveryLocationPersistence.js", () => ({ readDetectedLocation: () => ({ city: "Los Angeles", state: "CA" }) }));
vi.mock("../../../../lib/feedVideoCompose.js", () => ({
  notifyFeedVideoPosted: vi.fn(),
  postFeedAteVideo: (...args) => mockPostAte(...args),
}));
vi.mock("../../../../lib/foodActivityApi.js", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    searchReportPlaces: async ({ type, q }) => {
      if (type === "restaurant" && /bossa/i.test(q || "")) {
        return { results: [{ restaurant_id: 78946, restaurant_name: "Bossa Nova", city: "Los Angeles", state: "CA" }] };
      }
      if (type === "menu_item") return { results: [{ menu_item_id: 485626, item_name: "Caesar Salad", restaurant_id: 78946 }] };
      return { results: [] };
    },
  };
});

import ReportDealSheet from "../ReportDealSheet.jsx";
import { dayFromToday } from "../../../../lib/reportDealForm.js";

async function settle(ms = 300) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function withClip(testId = "report-deal-upload-input") {
  const clip = new File(["x"], "clip.mp4", { type: "video/mp4" });
  await act(async () => {
    fireEvent.change(screen.getByTestId(testId), { target: { files: [clip] } });
  });
  await settle(50);
}

beforeEach(() => {
  mockPostAte.mockClear();
  mockApiPost.mockClear();
  mockSeconds = 12;
  mockSignedIn = true;
  globalThis.URL.createObjectURL = vi.fn(() => "blob:clip");
  globalThis.URL.revokeObjectURL = vi.fn();
  // jsdom can't read video metadata: report the clip length the test asks for.
  const realCreate = document.createElement.bind(document);
  vi.spyOn(document, "createElement").mockImplementation((tag, opts) => {
    const el = realCreate(tag, opts);
    if (tag === "video") {
      Object.defineProperty(el, "src", {
        set() {
          Object.defineProperty(el, "duration", { value: mockSeconds });
          setTimeout(() => el.onloadedmetadata?.(), 0);
        },
      });
    }
    return el;
  });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Report a Deal sheet", () => {
  it("Record Deal: what to show, 20 seconds, talk about it, no copyrighted audio, User Reported", () => {
    render(<ReportDealSheet open onClose={() => {}} />);
    expect(screen.getByTestId("report-deal-seconds").textContent).toMatch(/Record up to 20 seconds\./);
    expect(screen.getByText("Show the food or special")).toBeTruthy();
    expect(screen.getByText("Talk about it: say the deal price")).toBeTruthy();
    // 2026-12-04 (Andre): clips keep their sound; the copyright reminder stays.
    const note = screen.getByTestId("report-deal-no-music").textContent;
    expect(note).toMatch(/Your voice is welcome/);
    expect(note).toMatch(/music or other copyrighted audio in the background/);
    expect(note).not.toMatch(/without sound/);
    expect(screen.getByText(/Your deal will be labeled/)).toBeTruthy();
  });

  it("listed restaurant + menu dish + typed details: post, then the report", async () => {
    render(<ReportDealSheet open onClose={() => {}} />);
    await withClip("report-deal-record-input");
    expect(screen.getByTestId("report-deal-tag")).toBeTruthy();
    fireEvent.change(screen.getByTestId("report-deal-place"), { target: { value: "bossa" } });
    await settle();
    fireEvent.click(screen.getByTestId("report-deal-place-78946"));
    fireEvent.change(screen.getByTestId("report-deal-dish"), { target: { value: "caesar" } });
    await settle();
    fireEvent.click(screen.getByTestId("report-deal-dish-485626"));
    fireEvent.change(screen.getByTestId("report-deal-price"), { target: { value: "9.99" } });
    fireEvent.change(screen.getByTestId("report-deal-type"), { target: { value: "bogo" } });
    fireEvent.click(screen.getByTestId("report-deal-valid-next"));
    fireEvent.click(screen.getByTestId("report-deal-valid-next"));
    expect(screen.getByTestId("report-deal-valid").textContent).toBe("Tomorrow");
    fireEvent.change(screen.getByTestId("report-deal-details"), { target: { value: "Student special" } });
    await act(async () => {
      fireEvent.click(screen.getByTestId("report-deal-post"));
    });
    await settle(20);
    expect(mockPostAte).toHaveBeenCalledTimes(1);
    expect(mockPostAte.mock.calls[0][0]).toMatchObject({
      whereType: "restaurant",
      restaurant: { restaurant_id: 78946 },
      items: [{ food_name: "Caesar Salad", menu_item_id: 485626, restaurant_id: 78946 }],
    });
    expect(mockApiPost).toHaveBeenCalledWith("/api/consumer/deal-reports", {
      clip_id: 905,
      restaurant_id: 78946,
      menu_item_id: 485626,
      description: "Student special",
      reported_price_cents: 999,
      deal_type: "bogo",
      ends_on: dayFromToday(1),
    });
    expect(screen.getByTestId("report-deal-done-line").textContent).toBe("Thanks! Your deal report is in Deals.");
  });

  it("restaurant not on Menuply: typed name + typed dish", async () => {
    render(<ReportDealSheet open onClose={() => {}} />);
    await withClip();
    fireEvent.change(screen.getByTestId("report-deal-place"), { target: { value: "Taco Stand Zed" } });
    fireEvent.change(screen.getByTestId("report-deal-dish"), { target: { value: "Al pastor" } });
    await act(async () => {
      fireEvent.click(screen.getByTestId("report-deal-post"));
    });
    await settle(20);
    expect(mockPostAte.mock.calls[0][0]).toMatchObject({ whereType: "other", restaurant: { restaurant_id: null, restaurant_name: "Taco Stand Zed" } });
    expect(mockApiPost).toHaveBeenCalledWith("/api/consumer/deal-reports", { clip_id: 905, place_name: "Taco Stand Zed", dish_name: "Al pastor" });
  });

  it("no restaurant or a bad price keeps Post Deal off", async () => {
    render(<ReportDealSheet open onClose={() => {}} />);
    await withClip();
    expect(screen.getByTestId("report-deal-post").disabled).toBe(true);
    fireEvent.change(screen.getByTestId("report-deal-place"), { target: { value: "Taco Stand Zed" } });
    expect(screen.getByTestId("report-deal-post").disabled).toBe(false);
    fireEvent.change(screen.getByTestId("report-deal-price"), { target: { value: "nine bucks" } });
    expect(screen.getByTestId("report-deal-post").disabled).toBe(true);
    expect(screen.getByText("Type the deal price, like 9.99.")).toBeTruthy();
  });

  it("clips: 25 seconds is fine (5-second buffer), longer is refused", async () => {
    mockSeconds = 25;
    const { unmount } = render(<ReportDealSheet open onClose={() => {}} />);
    await withClip();
    expect(screen.getByTestId("report-deal-tag")).toBeTruthy();
    unmount();
    mockSeconds = 31;
    render(<ReportDealSheet open onClose={() => {}} />);
    await withClip();
    expect(screen.getByTestId("report-deal-error").textContent).toBe("Pick a clip 25 seconds or shorter.");
    expect(screen.queryByTestId("report-deal-tag")).toBeNull();
  });

  it("a refused report never undoes the post", async () => {
    mockApiPost.mockImplementationOnce(async () => {
      throw Object.assign(new Error("Verify your email to report a deal."), { status: 403 });
    });
    render(<ReportDealSheet open onClose={() => {}} />);
    await withClip();
    fireEvent.change(screen.getByTestId("report-deal-place"), { target: { value: "Taco Stand Zed" } });
    await act(async () => {
      fireEvent.click(screen.getByTestId("report-deal-post"));
    });
    await settle(20);
    expect(mockPostAte).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("report-deal-done-line").textContent).toMatch(/Your clip posted, but the deal report didn't/);
  });

  it("signed out: asks to sign in", () => {
    mockSignedIn = false;
    render(<ReportDealSheet open onClose={() => {}} />);
    expect(screen.getByTestId("report-deal-sign-in")).toBeTruthy();
  });
});
