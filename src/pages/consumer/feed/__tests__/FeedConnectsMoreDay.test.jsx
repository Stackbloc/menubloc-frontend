/** More of What Your Connects Are Eating follows the day picked on the dashboard (Andre 2027-01-01: it always showed today). */
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DAYS = ["2027-01-01", "2027-01-02", "2027-01-03"]; // Friday, Saturday, Sunday
const plan = { source: "eating_plan", ref: "9", title: "Lunch", date: DAYS[2], time: "12:30", place_name: "Spot", organizer: { user_id: 3, name: "Jessica" }, action: "join" };
const calls = [];

vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));
vi.mock("../../../../components/InviteToEatModal.jsx", () => ({ default: () => null }));
vi.mock("../../myMenuply/ConnectsNowSection.jsx", () => ({ default: () => null }));
vi.mock("../../myMenuply/SocialPlanActionButton.jsx", () => ({ default: ({ testId }) => <button data-testid={testId}>Join</button> }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  // Only Sunday has a plan.
  getConnectsHome: vi.fn(async (q = {}) => {
    calls.push(q);
    return {
      ok: true,
      window: { key: q.window || "lunch" },
      days: DAYS.map((date) => ({ date, has_plans: date === DAYS[2] })),
      open_plans: q.date === DAYS[2] ? [plan] : [],
      eating_posts: [],
    };
  }),
  listConnections: async () => ({ accepted: [] }),
}));

import FeedConnectsDashboardPage from "../FeedConnectsDashboardPage.jsx";
import FeedConnectsEatingPage from "../FeedConnectsEatingPage.jsx";

const app = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/feed/connects" element={<FeedConnectsDashboardPage />} />
        <Route path="/feed/connects/eating" element={<FeedConnectsEatingPage />} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => { calls.length = 0; });
afterEach(cleanup);

describe("More keeps the picked day", () => {
  it("from the dashboard, More shows that day's plans", async () => {
    app("/feed/connects");
    fireEvent.click(await screen.findByTestId("connects-days-2"));
    await screen.findByTestId("connects-open-plans-all");
    await vi.waitFor(() => expect(calls.at(-1).date).toBe(DAYS[2]));
    calls.length = 0;
    fireEvent.click(screen.getByTestId("connects-open-plans-all"));
    const summary = await screen.findByTestId("connects-eating-summary");
    expect(summary.textContent.startsWith("1 on Sunday")).toBe(true);
    expect(calls.length).toBe(4);
    expect(calls.every((q) => q.date === DAYS[2])).toBe(true);
  });

  it("an empty picked day is named, and today is unchanged", async () => {
    app(`/feed/connects/eating?meal=lunch&day=${DAYS[1]}`);
    expect(await screen.findByText("Nothing from your Connects for Saturday yet.")).toBeTruthy();
    cleanup();
    calls.length = 0;
    app("/feed/connects/eating?meal=lunch");
    expect(await screen.findByText("Nothing from your Connects yet today.")).toBeTruthy();
    expect(calls.every((q) => !q.date)).toBe(true);
  });
});
