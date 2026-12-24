// R-020 (Andre 2026-12-09): Customize Today in every state; meal options stay with a plan; changing replaces it.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getTodayHome = vi.fn();
const calls = [];
const leaveSocialPlan = vi.fn();
const deleteSocialPlan = vi.fn();

vi.mock("../../../../lib/consumerApi.js", async (orig) => ({
  ...(await orig()),
  getTodayHome: (...a) => getTodayHome(...a),
  postTodayEvent: () => Promise.resolve({}),
  postTodaySkip: () => Promise.resolve({}),
  postTodayYes: () => { calls.push("yes"); return Promise.resolve({ plan: { source: "eating_plan", ref: "9", restaurant_id: 2, title: "Lunch at New Place" } }); },
  leaveSocialPlan: (...a) => leaveSocialPlan(...a),
  deleteSocialPlan: (...a) => deleteSocialPlan(...a),
}));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => ({ todayHome: true, socialPlans: true }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));

import FeedTodayPage from "../FeedTodayPage.jsx";

const pick = (id, name) => ({ restaurant_id: id, restaurant: { id, name, slug: `r-${id}` }, dish: null, rank: id, kind: "place", reason: { tag: "fave", text: "A favorite" } });
const body = (w, { plan = true, picks = [pick(1, "Old Place"), pick(2, "New Place")] } = {}) => ({
  window: { key: w }, date: "2026-12-09", days: [], has_saves: true, picks, more: [], cravings: [],
  social: {}, my_plan: plan ? { source: "eating_plan", ref: "5", restaurant_id: 1, title: "Lunch at Old Place", place_name: "Old Place" } : null,
});
const open = (opts) => {
  getTodayHome.mockImplementation((q) => Promise.resolve(body(new URLSearchParams(String(q).split("?").pop()).get("window") || "lunch", opts)));
  return render(<MemoryRouter><FeedTodayPage /></MemoryRouter>);
};

beforeEach(() => {
  calls.length = 0;
  window.localStorage.clear();
  leaveSocialPlan.mockReset().mockImplementation(() => { calls.push("leave"); return Promise.reject(Object.assign(new Error("own"), { payload: { code: "own_plan" } })); });
  deleteSocialPlan.mockReset().mockImplementation(() => { calls.push("delete"); return Promise.resolve({}); });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Today with a plan", () => {
  it("keeps the other options and Customize Today", async () => {
    open();
    expect(await screen.findByTestId("today-swap-2")).toBeTruthy();
    expect(screen.getByTestId("today-customize")).toBeTruthy();
    expect(screen.queryByTestId("today-swap-1")).toBeNull();
  });

  it("changing asks first; Cancel changes nothing", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    open();
    fireEvent.click(await screen.findByTestId("today-swap-2"));
    expect(confirm).toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it("confirming makes the new plan first, then removes the old one", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    open();
    fireEvent.click(await screen.findByTestId("today-swap-2"));
    await waitFor(() => expect(calls).toEqual(["yes", "leave", "delete"]));
  });

  it("Customize Today shows with no plan and no suggestions", async () => {
    open({ plan: false, picks: [] });
    expect(await screen.findByTestId("today-empty")).toBeTruthy();
    expect(screen.getByTestId("today-customize")).toBeTruthy();
  });
});

// Andre 2026-12-13: a meal that's over keeps its suggestion but is not asked about.
describe("Today suggestion after the meal is over", () => {
  const at = (hour) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, hour, 15));
    window.localStorage.clear();
  };
  afterEach(() => vi.useRealTimers());
  const tapBreakfast = async () => fireEvent.click(await screen.findByTestId("today-window-breakfast"));

  it("during the meal it asks", async () => {
    at(8);
    open({ plan: false });
    expect((await screen.findByTestId("today-place-1")).textContent).toBe("Breakfast at Old Place?");
    expect(screen.getByTestId("today-yes-1")).toBeTruthy();
  });
  it("after the meal: same suggestion, no question, no answer buttons", async () => {
    at(12);
    open({ plan: false });
    await tapBreakfast();
    await waitFor(() => expect(screen.getByTestId("today-place-1").textContent).toBe("Breakfast at Old Place"));
    expect(screen.queryByTestId("today-yes-1")).toBeNull();
    expect(screen.queryByTestId("today-no-1")).toBeNull();
    expect(screen.queryByTestId("today-swap-1")).toBeNull();
  });
});

// Andre 2026-12-13: at 8:31 PM the Lunch tab must not ask to join anyone's lunch.
describe("A Connect's plan after the meal is over", () => {
  afterEach(() => vi.useRealTimers());
  it("lunch at 8:31 PM: the place stays; no Join question, button, status or time", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 20, 31));
    window.localStorage.clear();
    const friend = { ...pick(1, "Grace Spot"), reason: { tag: "group_plan", label: "Group plan", line: "Grace is going" }, plan: { source: "eating_plan", ref: "9", time: "12:30", people: ["Grace"], people_count: 1, action: "ask" } };
    open({ plan: false, picks: [friend] });
    fireEvent.click(await screen.findByTestId("today-window-lunch"));
    await waitFor(() => expect(screen.getByTestId("today-place-1").textContent).toBe("Lunch at Grace Spot"));
    expect(screen.queryByText(/Join/)).toBeNull();
    expect(screen.queryByText("Grace is going")).toBeNull();
    expect(screen.queryByText("Status")).toBeNull();
    expect(screen.queryByText(/12:30/)).toBeNull();
    expect(screen.queryByTestId("today-yes-1")).toBeNull();
    expect(screen.queryByTestId("today-status-ask")).toBeNull();
  });

  // Andre 2026-12-21: still labeled as the Connect's plan, quietly marked expired.
  it("lunch at 8:31 PM: says whose plan it was and 'Plan expired', in a muted style", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 9, 20, 31));
    window.localStorage.clear();
    const friend = { ...pick(1, "Grace Spot"), reason: { tag: "group_plan", label: "Group plan", line: "Grace and Ola are going" }, plan: { source: "eating_plan", ref: "9", time: "12:30", people: ["Grace", "Ola"], people_count: 2, action: "ask" } };
    open({ plan: false, picks: [friend] });
    fireEvent.click(await screen.findByTestId("today-window-lunch"));
    await waitFor(() => expect(screen.getByTestId("today-place-1").textContent).toBe("Lunch at Grace Spot"));
    expect(screen.getByText("Group plan")).toBeTruthy();
    expect(screen.getByText("Grace & Ola were going")).toBeTruthy();
    const note = screen.getByTestId("today-plan-expired-1");
    expect(note.textContent).toBe("Plan expired");
    expect(note.style.color).not.toMatch(/red|#f00|#d00|#c00/i);
    expect(screen.queryByTestId("today-yes-1")).toBeNull();
  });
});
