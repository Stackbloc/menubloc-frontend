// @vitest-environment jsdom
// 2026-12-26 (Andre): from a plan's Invite people, Who's Available sends that plan; text is the last option.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  getSocialPlanDetail: vi.fn(async () => ({ plan: { title: "Lunch at Cafe Dulce", date: "2030-01-04", time: "12:30", share_path: "/account/what-we-doing/abc", invited_user_ids: [] } })),
  getWhosAvailableAll: vi.fn(async (q) => ({ whos_available: q.window === "lunch" ? { count: 1, people: [{ user_id: 8, name: "Maya", kind: "up_for" }] } : { count: 0, people: [] } })),
  sendSocialPlan: vi.fn(async () => ({ sent_to: [8], skipped: [] })),
}));
vi.mock("../../../../lib/consumerApi.js", async (orig) => ({ ...(await orig()), ...api }));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true }) }));
vi.mock("../../../../components/InviteToEatModal.jsx", () => ({ default: () => null }));

import FeedWhosAvailablePage, { planSlot } from "../FeedWhosAvailablePage.jsx";
import { smsHref } from "../../../../lib/textInvite.js";

const at = (url) => render(<MemoryRouter initialEntries={[url]}><FeedWhosAvailablePage /></MemoryRouter>);
afterEach(cleanup);

describe("invite to an existing plan", () => {
  it("lists the plan's day, sends the plan on Invite, and offers text last", async () => {
    at("/feed/connects/available?plan=eating_plan:5");
    fireEvent.click(await screen.findByTestId("who-available-invite-8"));
    await waitFor(() => expect(screen.getByTestId("who-available-invite-8").textContent).toBe("Invited ✓"));
    expect(api.sendSocialPlan).toHaveBeenCalledWith("eating_plan", "5", [8]);
    expect(api.getWhosAvailableAll).toHaveBeenCalledWith({ window: "lunch", date: "2030-01-04" });
    const page = screen.getByTestId("who-available-page");
    const text = page.querySelector('[data-testid="who-available-text-invite"]');
    expect(text).toBeTruthy();
    expect(page.lastElementChild).toBe(text);
  });

  it("without a plan text is still offered", async () => {
    at("/feed/connects/available");
    expect(await screen.findByTestId("who-available-text-invite")).toBeTruthy();
  });

  it("builds the message and the late-night day", () => {
    expect(smsHref("a b")).toBe("sms:?&body=a%20b");
    expect(planSlot("2030-01-04", "01:00")).toEqual({ meal: "late", day: "2030-01-03" });
  });
});
