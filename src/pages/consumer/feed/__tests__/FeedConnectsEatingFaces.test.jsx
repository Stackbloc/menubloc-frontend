/** More page of What Your Connects Are Eating (Andre 2026-12-25): same name as the section, a face for every Connect. */
import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

const PLAN = { source: "eating_plan", ref: "1", title: "Meal", date: "2026-12-25", time: "12:30", place_name: "Spot", organizer: { user_id: 4, name: "Kevin Cho" }, going: [{ user_id: 7, name: "Maya Lee" }, { user_id: 8, name: "Jordan" }], action: "join" };

vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));
vi.mock("../../myMenuply/SocialPlanActionButton.jsx", () => ({ default: () => null }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getConnectsHome: vi.fn(async () => ({ open_plans: [PLAN], eating_posts: [] })),
  resolveConsumerMediaUrl: (u) => u,
}));

import FeedConnectsEatingPage from "../FeedConnectsEatingPage.jsx";

afterEach(cleanup);

it("is titled like the section and shows every Connect on a plan", async () => {
  render(<MemoryRouter><FeedConnectsEatingPage /></MemoryRouter>);
  expect((await screen.findByTestId("connect-face-1-7")).textContent).toBe("ML");
  expect(screen.getByTestId("connect-face-1-8").textContent).toBe("J");
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("What Your Connects Are Eating");
  expect(screen.getByTestId("eating-1").textContent).toContain("KC");
});
