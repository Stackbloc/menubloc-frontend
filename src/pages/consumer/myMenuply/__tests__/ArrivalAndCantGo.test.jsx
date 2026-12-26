// 2026-12-26 (Andre): "Can't go" on a plan sent to me, and "On my way, N minutes away" (5, 10, 15, 20, 30+).
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getSocialPlanDetail: vi.fn(),
  declineSocialPlan: vi.fn(async () => ({ ok: true })),
  setPlanArrival: vi.fn(),
  clearPlanArrival: vi.fn(async () => ({ ok: true })),
}));
vi.mock("../../../../lib/consumerApi.js", () => api);
vi.mock("../SocialPlanActionButton.jsx", () => ({ default: () => <button type="button">Join</button> }));

import ArrivalBox from "../ArrivalBox.jsx";
import SentPlanCard from "../SentPlanCard.jsx";

const detail = (plan) => api.getSocialPlanDetail.mockResolvedValue({ ok: true, plan: { source: "eating_plan", ref: "5", title: "Lunch", ...plan } });

beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("Can't go and On my way", () => {
  it("Can't go tells the server once and says so", async () => {
    detail({ my_invite: "invited", action: "join" });
    render(<SentPlanCard planKey="eating_plan:5" />);
    fireEvent.click(await screen.findByTestId("sent-plan-cant-go"));
    expect(await screen.findByTestId("sent-plan-declined")).toBeTruthy();
    expect(api.declineSocialPlan).toHaveBeenCalledWith("eating_plan", "5");
  });

  it("offers 5, 10, 15, 20 and 30+, sends the pick, and shows who else is coming", async () => {
    detail({ arrival: { can_share: true, mine: null, people: [{ user_id: 8, name: "Maya", label: "10 minutes away" }] } });
    api.setPlanArrival.mockResolvedValue({ arrival: { can_share: true, mine: 30, people: [] } });
    render(<ArrivalBox source="eating_plan" planRef="5" />);
    expect(await screen.findByText("Maya is on the way, 10 minutes away")).toBeTruthy();
    expect(screen.getAllByRole("button").map((b) => b.textContent)).toEqual(["5", "10", "15", "20", "30+"]);
    fireEvent.click(screen.getByLabelText("30+ minutes away"));
    await waitFor(() => expect(api.setPlanArrival).toHaveBeenCalledWith("eating_plan", "5", 30));
    expect(await screen.findByText(/You’re on the way, 30\+ minutes away/)).toBeTruthy();
  });

  it("shows nothing when the plan isn't today and nobody is coming", async () => {
    detail({ arrival: { can_share: false, mine: null, people: [] } });
    render(<ArrivalBox source="eating_plan" planRef="5" />);
    await waitFor(() => expect(api.getSocialPlanDetail).toHaveBeenCalled());
    expect(screen.queryByRole("button")).toBeNull();
  });
});
