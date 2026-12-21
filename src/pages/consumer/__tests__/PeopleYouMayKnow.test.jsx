/* @vitest-environment jsdom */
/** People You May Know on the website (plan 88 Phase 1, 2026-12-21): dashboard, page, introduction, owner numbers. */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

let pool;
let fails;
let connectFails;
const gone = new Set();
const person = (id, name, reason = "2 mutual Connects") => ({ user_id: id, name, avatar_url: null, reason, reason_code: "mutual" });
const api = vi.hoisted(() => ({}));
vi.mock("../../../context/ConsumerContext.jsx", () => {
  const value = { isAuthenticated: true, loading: false, consumer: { id: 7 }, profile: { first_name: "Dee" }, refreshSession: async () => {} };
  return { useConsumer: () => value };
});
vi.mock("../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));
vi.mock("../../../hooks/useMyInviteCode.js", () => ({ useMyInviteCode: () => null }));
vi.mock("../../../lib/pendingQrConnect.js", () => ({ loadPendingQrConnect: () => null }));
vi.mock("../../../components/BottomNav.jsx", () => ({ default: () => null }));
vi.mock("../../../components/StickyPageHeader.jsx", () => ({ default: () => null }));
vi.mock("../../../components/cluster/WhatPeopleAreEating.jsx", () => ({ default: () => null }));
vi.mock("../../../components/foodActivity/ImEatingComposer.jsx", () => ({ default: () => null }));
vi.mock("../../../components/share/ShareModal.jsx", () => ({ default: () => null }));
vi.mock("../../../components/consumer/QrConnectConfirmStep.jsx", () => ({ default: () => null }));
vi.mock("../feed/FeedConnectsPage.jsx", () => ({ default: () => null }));
vi.mock("../../../lib/consumerApi.js", async (original) => {
  const names = ["getConnectsHome", "listConnections", "getPeopleYouMayKnow", "requestConnection", "dismissPersonYouMayKnow", "restorePersonYouMayKnow", "getSocialOnboarding", "putSocialOnboarding"];
  return { ...(await original()), ...Object.fromEntries(names.map((n) => [n, (...args) => api[n](...args)])) };
});

import FeedConnectsDashboardPage from "../feed/FeedConnectsDashboardPage.jsx";
import FeedPeopleYouMayKnowPage from "../feed/FeedPeopleYouMayKnowPage.jsx";
import SocialOnboardingPage from "../SocialOnboardingPage.jsx";
import { nextPendingStep, normalizeSocialOnboardingState } from "../../../lib/socialOnboardingState.js";

const show = (el) => render(<MemoryRouter>{el}</MemoryRouter>);
Object.assign(api, {
  getConnectsHome: async () => ({ ok: true, window: { key: "lunch" }, days: [], tiles: {}, whos_available: { count: 0, people: [] }, open_plans: [] }),
  listConnections: async () => ({ accepted: [] }),
  getPeopleYouMayKnow: vi.fn(async ({ limit, offset = 0 }) => {
    if (fails) throw new Error("Server error");
    const left = pool.filter((p) => !gone.has(p.user_id));
    return { ok: true, enabled: true, people: left.slice(offset, offset + limit), has_more: left.length > offset + limit };
  }),
  requestConnection: vi.fn(async (b) => {
    if (connectFails) throw new Error("Cannot connect with this diner");
    gone.add(b.recipient_user_id);
  }),
  dismissPersonYouMayKnow: vi.fn(async (id) => gone.add(id)),
  restorePersonYouMayKnow: vi.fn(async (id) => gone.delete(id)),
  getSocialOnboarding: async () => ({ onboarding: { status: "in_progress", steps: { welcome: "done", dining_crew: "done" }, updated_at: "2026-12-21T00:00:00Z" } }),
  putSocialOnboarding: vi.fn(async () => ({})),
});

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  gone.clear();
  fails = false;
  connectFails = false;
  pool = [person(21, "Nora", "Joined from your invite"), person(22, "Omar"), person(23, "Pia"), person(24, "Quinn")];
});
afterEach(cleanup);

describe("Connects dashboard", () => {
  it("three people under the dining sections, with why and See All", async () => {
    show(<FeedConnectsDashboardPage />);
    await screen.findByTestId("connects-pymk");
    expect(screen.getByTestId("may-know-21").textContent).toMatch(/Nora.*Joined from your invite.*Connect/);
    expect(screen.queryByTestId("may-know-24")).toBeNull();
    const html = document.body.innerHTML;
    const at = ["connects-open-plans", "connects-pymk", "connects-meet-new"].map((id) => html.indexOf(`data-testid="${id}"`));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(screen.getByTestId("connects-pymk-all").getAttribute("href")).toBe("/feed/connects/may-know");
  });
  it.each([["nobody", () => (pool = [])], ["an error", () => (fails = true)]])("%s: no section, dashboard untouched", async (_n, set) => {
    set();
    show(<FeedConnectsDashboardPage />);
    await screen.findByTestId("connects-meet-new");
    await waitFor(() => expect(api.getPeopleYouMayKnow).toHaveBeenCalled());
    expect(screen.queryByTestId("connects-pymk")).toBeNull();
  });
});

describe("the page", () => {
  it("Connect sends the ordinary request marked as a suggestion, then reads Requested", async () => {
    show(<FeedPeopleYouMayKnowPage />);
    fireEvent.click(await screen.findByTestId("may-know-22-connect"));
    await waitFor(() => expect(screen.getByTestId("may-know-22-connect").textContent).toBe("Requested"));
    expect(api.requestConnection.mock.calls).toEqual([[{ recipient_user_id: 22, source: "people_you_may_know" }]]);
    expect(screen.queryByTestId("may-know-22-dismiss")).toBeNull();
  });
  it("a refused request goes back to Connect and says why", async () => {
    connectFails = true;
    show(<FeedPeopleYouMayKnowPage />);
    fireEvent.click(await screen.findByTestId("may-know-22-connect"));
    expect((await screen.findByRole("alert")).textContent).toBe("Cannot connect with this diner");
    expect(screen.getByTestId("may-know-22-connect").textContent).toBe("Connect");
  });
  it("× hides the person; Undo puts them back in place", async () => {
    show(<FeedPeopleYouMayKnowPage />);
    fireEvent.click(await screen.findByTestId("may-know-22-dismiss"));
    expect(screen.queryByTestId("may-know-22")).toBeNull();
    fireEvent.click(await screen.findByTestId("may-know-undo-button"));
    await screen.findByTestId("may-know-22");
    expect(api.dismissPersonYouMayKnow).toHaveBeenCalledWith(22);
    expect(api.restorePersonYouMayKnow).toHaveBeenCalledWith(22);
    expect(screen.getAllByTestId(/^may-know-\d+$/).map((e) => e.dataset.testid)).toEqual(["may-know-21", "may-know-22", "may-know-23", "may-know-24"]);
  });
  it("Show more continues after the people already asked or hidden, repeating nobody", async () => {
    pool = Array.from({ length: 25 }, (_, i) => person(100 + i, `P${i}`));
    show(<FeedPeopleYouMayKnowPage />);
    fireEvent.click(await screen.findByTestId("may-know-100-connect"));
    await waitFor(() => expect(screen.getByTestId("may-know-100-connect").textContent).toBe("Requested"));
    fireEvent.click(screen.getByTestId("may-know-101-dismiss"));
    fireEvent.click(screen.getByTestId("may-know-more"));
    await screen.findByTestId("may-know-124");
    expect(screen.getAllByTestId(/^may-know-\d+$/)).toHaveLength(24);
    expect(screen.queryByTestId("may-know-more")).toBeNull();
  });
  it("nobody: one plain line", async () => {
    pool = [];
    show(<FeedPeopleYouMayKnowPage />);
    await screen.findByText("No suggestions right now.");
  });
});

describe("introduction", () => {
  it("someone already past this point is not pulled back to it", () => {
    const at = (steps) => nextPendingStep(normalizeSocialOnboardingState({ status: "in_progress", steps }));
    const before = { welcome: "done", dining_crew: "done", invite_friends: "done" };
    expect(at(before)).toBe("people_you_may_know");
    expect(at({ ...before, expand_crew: "skipped" })).toBe("food_camera");
  });
  const toStep = async () => {
    show(<SocialOnboardingPage />);
    await screen.findByTestId("social-onboarding-invite-friends");
    expect(api.getPeopleYouMayKnow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Not now"));
  };
  it("comes right after Invite friends and can be skipped", async () => {
    await toStep();
    await screen.findByTestId("social-onboarding-people-you-may-know");
    expect(api.getPeopleYouMayKnow.mock.calls[0][0].surface).toBe("onboarding");
    fireEvent.click(screen.getByText("Not now"));
    await screen.findByText("Want to expand your Circle?");
    expect(api.putSocialOnboarding.mock.lastCall[0].steps.people_you_may_know).toBe("skipped");
  });
  it.each([["nobody", () => (pool = [])], ["an error", () => (fails = true)]])("with %s it moves on by itself", async (_n, set) => {
    set();
    await toStep();
    await screen.findByText("Want to expand your Circle?");
    expect(screen.queryByTestId("social-onboarding-people-you-may-know")).toBeNull();
  });
});
