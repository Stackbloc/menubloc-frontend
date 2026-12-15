/** More page of What Your Connects Are Eating (Andre 2026-12-15): itemized by meal, in colour, the meal you came from first, totals that add up. */
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

const plan = (ref, time) => ({ source: "eating_plan", ref, title: "Meal", date: "2026-12-15", time, place_name: "Spot", organizer: { user_id: 4, name: "Kevin" }, action: "join" });
const PLANS = [plan("1", "08:00"), plan("2", "12:30"), plan("3", "13:00"), plan("4", "19:00"), plan("5", null)];
const post = (id) => ({ id, user_id: 9, name: "Ann", food_name: "Pasta", eaten_on: "2026-12-15" });
const POSTS = { breakfast: [post(1), post(2)], lunch: [post(2)], dinner: [post(2)], late: [post(2)] };

vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));
vi.mock("../../myMenuply/SocialPlanActionButton.jsx", () => ({ default: ({ testId }) => <button data-testid={testId}>Join</button> }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getConnectsHome: vi.fn(async ({ window: w }) => ({ open_plans: PLANS, eating_posts: POSTS[w] || [] })),
}));

import FeedConnectsEatingPage from "../FeedConnectsEatingPage.jsx";
import { groupEating } from "../connectsShared.js";

afterEach(cleanup);
const page = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/feed/connects/eating" element={<FeedConnectsEatingPage />} />
      </Routes>
    </MemoryRouter>
  );

describe("groupEating", () => {
  const order = (first) => groupEating(PLANS, POSTS, first).map((g) => `${g.key}:${g.plans.length}:${g.posts.length}`);
  it("day order by default; the meal you came from first; Any time last", () => {
    expect(order(null)).toEqual(["breakfast:1:1", "lunch:2:0", "dinner:1:0", "any:1:1"]);
    expect(order("lunch")).toEqual(["lunch:2:0", "breakfast:1:1", "dinner:1:0", "any:1:1"]);
    expect(order("dinner")).toEqual(["dinner:1:0", "breakfast:1:1", "lunch:2:0", "any:1:1"]);
  });
});

describe("More page", () => {
  it("lists the picked meal first and the numbers add up", async () => {
    page("/feed/connects/eating?meal=dinner");
    await screen.findByTestId("connects-eating-group-dinner");
    const groups = [...document.querySelectorAll('[data-testid^="connects-eating-group-"]')].filter((n) => n.tagName === "SECTION").map((n) => n.getAttribute("data-testid").replace("connects-eating-group-", ""));
    expect(groups).toEqual(["dinner", "breakfast", "lunch", "any"]);
    const counts = [...document.querySelectorAll('[data-testid$="-count"]')].map((n) => Number(n.textContent));
    const rows = document.querySelectorAll('[data-testid^="eating-"]:not([data-testid$="-action"])').length;
    expect(counts.reduce((a, b) => a + b, 0)).toBe(rows);
    expect(screen.getByTestId("connects-eating-summary").textContent.startsWith(`${rows} today`)).toBe(true);
  });
});
