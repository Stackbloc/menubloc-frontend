/* @vitest-environment jsdom */
/**
 * Create a Post on the website (flag unified_post): the five choices, and what each one posts.
 * With the flag off, Post is the clip sheet as before. Uploads and the API are mocked.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";

let flagOn = true;
let signedIn = true;
const mockMeal = vi.fn(async () => ({ entry: { id: 501 } }));
const mockDish = vi.fn(async () => ({ dish: { id: 7 } }));

vi.mock("../../../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => ({ unifiedPost: flagOn }) }));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: signedIn }) }));
vi.mock("../../../social/MenuplyMediaPicker.jsx", () => ({ default: () => null }));
vi.mock("../../../../pages/consumer/myMenuply/EatingComposeSheet.jsx", () => ({ default: () => null }));
vi.mock("../../../../lib/consumerCameraCapture.js", () => ({ inlineCameraSupported: () => false, preferInlineCamera: () => false }));
vi.mock("../../../../lib/nativeVideoCapture.js", () => ({ normalizeNativeVideoFile: async (f) => f }));
vi.mock("../../../../lib/foodTypesApi.js", () => ({ searchFoodTypes: async () => [] }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  createWhatIAteMeal: (...a) => mockMeal(...a),
  uploadWhatIAteTodayPhoto: async () => ({ ok: true, video_url: "https://cdn/clip.mp4", media_kind: "video" }),
  updateWhatIAteToday: vi.fn(),
  whatIAteTodayLocalDate: () => "2026-12-10",
  createWantToEat: vi.fn(),
  uploadWantToEatPhoto: vi.fn(),
  uploadEatingPlanMedia: vi.fn(),
  updateWhatWeDoingSession: vi.fn(),
}));
vi.mock("../../../../lib/eatingMediaUtils.js", () => ({ eatingMediaFromUpload: (u) => ({ photo_url: null, video_url: u.video_url }), isVideoFile: () => true }));
vi.mock("../../../../lib/homemadeDishApi.js", () => ({ createHomemadeDish: (...a) => mockDish(...a) }));
vi.mock("../../../../lib/foodActivityApi.js", async (importOriginal) => ({
  ...(await importOriginal()),
  searchReportPlaces: async () => ({ results: [] }),
}));

import FeedVideoComposeOverlay from "../FeedVideoComposeOverlay.jsx";
import { OPEN_REPORT_DEAL_EVENT } from "../../../../lib/dealReportsApi.js";

const open = (onClose = () => {}) => render(<FeedVideoComposeOverlay open category="post" onClose={onClose} />);
const choose = (type) => fireEvent.click(screen.getByTestId(`create-post-${type}`));
const type = (id, value) => fireEvent.change(screen.getByTestId(id), { target: { value } });

async function withClip() {
  await act(async () => {
    fireEvent.change(screen.getByTestId("quick-post-upload-input"), { target: { files: [new File(["x"], "clip.mp4", { type: "video/mp4" })] } });
  });
  await screen.findByTestId("quick-post-food");
}
async function post() {
  await act(async () => {
    fireEvent.click(screen.getByTestId("quick-post-submit"));
  });
}

beforeEach(() => {
  flagOn = true;
  signedIn = true;
  mockMeal.mockClear();
  mockDish.mockClear();
  globalThis.URL.createObjectURL = vi.fn(() => "blob:clip");
  globalThis.URL.revokeObjectURL = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(cleanup);

describe("Create a Post (web)", () => {
  it("flag off: Post is the clip sheet as before, and sends no post type", async () => {
    flagOn = false;
    open();
    expect(screen.queryByText("Create a Post")).toBeNull();
    await withClip();
    expect(screen.queryByTestId("quick-post-caption")).toBeNull();
    type("quick-post-food", "tacos");
    await post();
    expect(mockMeal.mock.calls[0][0]).not.toHaveProperty("post_type");
  });

  it("shows the five choices, with the Deal icon on Report a Deal", () => {
    open();
    for (const t of ["eating", "endorsement", "deal", "cooking", "general"]) expect(screen.getByTestId(`create-post-${t}`)).toBeTruthy();
    expect(screen.getByTestId("create-post-deal").querySelector('[data-testid="deal-icon"]')).toBeTruthy();
  });

  it("Report a Deal closes Post and opens the deal sheet", () => {
    const onClose = vi.fn();
    const onDeal = vi.fn();
    window.addEventListener(OPEN_REPORT_DEAL_EVENT, onDeal);
    open(onClose);
    choose("deal");
    window.removeEventListener(OPEN_REPORT_DEAL_EVENT, onDeal);
    expect(onClose).toHaveBeenCalled();
    expect(onDeal).toHaveBeenCalled();
  });

  it("signed out: Eating opens the clip step; the others ask you to sign in", () => {
    signedIn = false;
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    open();
    for (const t of ["endorsement", "cooking", "general"]) choose(t);
    expect(assign.mock.calls.map((c) => c[0])).toEqual(Array(3).fill("/account/login?next=%2Ffeed"));
    choose("eating");
    expect(screen.getByTestId("quick-post-upload-input")).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it("back from the clip step returns to the choices", () => {
    open();
    choose("eating");
    fireEvent.click(screen.getByTestId("quick-post-cancel"));
    expect(screen.getByTestId("create-post-eating")).toBeTruthy();
  });

  it("Eating: sends its type; the caption is not the food name", async () => {
    open();
    choose("eating");
    await withClip();
    type("quick-post-caption", "So good");
    type("quick-post-food", "tacos");
    await post();
    const body = mockMeal.mock.calls[0][0];
    expect(body).toMatchObject({ post_type: "eating", comment: "So good" });
    expect(body.items[0].food_name).toBe("tacos");
  });

  it("General: the clip alone is enough", async () => {
    open();
    choose("general");
    await withClip();
    type("quick-post-caption", "Anyone tried the new food hall?");
    await post();
    const body = mockMeal.mock.calls[0][0];
    expect(body).toMatchObject({ post_type: "general", comment: "Anyone tried the new food hall?" });
    expect(body.items[0].food_name).toBe("");
  });

  it("Endorse: needs the restaurant, then posts as a recommendation", async () => {
    open();
    choose("endorsement");
    await withClip();
    expect(screen.queryByTestId("quick-post-at-home")).toBeNull();
    await post();
    expect(mockMeal).not.toHaveBeenCalled();
    expect(screen.getByTestId("quick-post-need-place")).toBeTruthy();
    type("quick-post-where", "Tiny Taqueria");
    await post();
    const body = mockMeal.mock.calls[0][0];
    expect(body).toMatchObject({ post_type: "endorsement", place_name: "Tiny Taqueria" });
    expect(body.items[0].is_recommend).toBe(true);
  });

  it("General cooked at home with no dish: no food name, never the caption", async () => {
    open();
    choose("general");
    await withClip();
    type("quick-post-caption", "Meal prep Sunday");
    fireEvent.click(screen.getByTestId("quick-post-at-home"));
    await post();
    expect(mockMeal.mock.calls[0][0].items[0].food_name).toBe("");
  });

  it("Retake and Remove under the clip; caption stops at 280", async () => {
    open();
    choose("eating");
    await withClip();
    expect(screen.getByTestId("quick-post-retake")).toBeTruthy();
    type("quick-post-caption", "a".repeat(300));
    expect(screen.getByTestId("quick-post-caption").value).toHaveLength(280);
    fireEvent.click(screen.getByTestId("quick-post-remove"));
    expect(screen.getByTestId("quick-post-title").textContent).toBe("Capture Your Clip");
  });

  it("a choice made on the bottom-bar X goes straight to its clip step", () => {
    render(<FeedVideoComposeOverlay open category="post" initialKind="cooking" onClose={() => {}} />);
    expect(screen.getByTestId("quick-post-upload-input")).toBeTruthy();
    expect(screen.queryByTestId("create-post-eating")).toBeNull();
  });

  it("Cooking: no restaurant row; posts a homemade dish with its caption", async () => {
    open();
    choose("cooking");
    await withClip();
    expect(screen.queryByTestId("quick-post-where")).toBeNull();
    type("quick-post-food", "Birria");
    type("quick-post-caption", "Sunday pot");
    await post();
    expect(mockDish.mock.calls[0][0]).toMatchObject({ name: "Birria", description: "Sunday pot" });
    expect(mockMeal).not.toHaveBeenCalled();
    // Posted!, with no price or tag editing for a homemade dish.
    expect(screen.getByTestId("quick-post-done-title").textContent).toBe("Posted!");
    expect(screen.queryByTestId("quick-post-price")).toBeNull();
    expect(screen.queryByTestId("quick-post-edit-tags")).toBeNull();
  });
});
