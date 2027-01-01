/* @vitest-environment jsdom */

/** My Vibe (web follows the app's AvailabilityCard, plan 41, 2026-11-13). */
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ymd } from "../../../../lib/myVibe.js";

const today = ymd(new Date());
const tomorrowDate = new Date();
tomorrowDate.setDate(tomorrowDate.getDate() + 1);
const tomorrow = ymd(tomorrowDate);

const api = vi.hoisted(() => ({
  getAvailability: vi.fn(),
  setAvailability: vi.fn(async () => ({})),
  postHungryNow: vi.fn(async () => ({})),
  suggestHungryFor: vi.fn(async () => ({ suggestions: [] })),
  clearHungryNow: vi.fn(async () => ({})),
  setRightNowVibe: vi.fn(async () => ({})),
  postUpFor: vi.fn(async () => ({})),
  postHappyHour: vi.fn(async () => ({})),
  clearUpFor: vi.fn(async () => ({})),
  listMySocialPlans: vi.fn(),
  listMyCircles: vi.fn(async () => ({ circles: [{ id: 7, name: "Roommates" }] })),
  createSocialPlan: vi.fn(async () => ({ plan: { key: "k" } })),
  deleteSocialPlan: vi.fn(async () => ({})),
  getConsumerProfile: vi.fn(async () => ({ profile: { discoverability: "anyone", search_vibe_audience: "connects" } })),
  updateConsumerProfile: vi.fn(async () => ({})),
  updateSearchVibeAudience: vi.fn(async () => ({})),
  sendEduVerification: vi.fn(async () => ({})),
}));
vi.mock("../../../../lib/consumerApi.js", async (orig) => ({ ...(await orig()), ...api }));
const places = vi.hoisted(() => ({
  searchReportPlaces: vi.fn(async ({ q }) => ({ results: String(q).toLowerCase().startsWith("pho") ? [{ restaurant_id: 3, restaurant_name: "Pho House", city: "Los Angeles", state: "CA" }] : [] })),
}));
vi.mock("../../../../lib/foodActivityApi.js", async (orig) => ({ ...(await orig()), ...places }));

import MyVibeCard from "../MyVibeCard.jsx";

const avail = (over = {}) => ({ availability: { available: true, hungry: false, up_for: [], ...over } });

beforeEach(() => {
  vi.clearAllMocks();
  api.getAvailability.mockResolvedValue(avail());
  api.listMySocialPlans.mockResolvedValue({ plans: [] });
});
afterEach(cleanup);

describe("MyVibeCard", () => {
  it("is titled My Availability; Available is passive (never a choice); the vibes, Eating at home and Pause", async () => {
    render(<MyVibeCard discover="connects" />);
    expect(screen.getByText("My Availability")).toBeTruthy();
    expect((await screen.findByTestId("my-vibe-none")).textContent).toBe("Available: people can find you. Pick a vibe below to show first.");
    expect(screen.getByTestId("my-vibe-set-hungry").textContent).toMatch(/Hungry now/);
    // 2026-11-28 (Andre: "do away with another day - that is why we have create event/plans").
    expect(screen.queryByTestId("my-vibe-set-upfor")).toBeNull();
    expect(document.body.textContent).not.toMatch(/later this week|Another day/);
    expect(screen.getByTestId("my-vibe-set-social").textContent).toMatch(/✨ Feeling Social/);
    expect(screen.getByTestId("my-vibe-set-custom").textContent).toMatch(/Write your own vibe/);
    expect(screen.getByTestId("my-vibe-set-home").textContent).toMatch(/Eating at home/);
    expect(screen.getByTestId("availability-pause").textContent).toMatch(/Pause/);
    expect(screen.queryByTestId("my-vibe-set-available")).toBeNull();
    expect(document.body.textContent).not.toMatch(/Me time|Not sure today/);
  });

  it("active rows report Up for X · Day, with Remove (2026-11-28: no Change; a later day is a plan)", async () => {
    api.getAvailability.mockResolvedValue(avail({ hungry: true, up_for: [{ date: today, window: "lunch" }, { date: tomorrow, window: "coffee" }] }));
    api.listMySocialPlans.mockResolvedValue({
      plans: [{ key: "eating_plan-5", source: "eating_plan", id: 5, date: tomorrow, time: null, at_home: true, my_status: "organizer", visibility: "circle", circle_id: 7 }],
    });
    render(<MyVibeCard discover="connects" />);
    expect(await screen.findByTestId("my-vibe-hungry")).toBeTruthy();
    expect(screen.getByTestId(`my-vibe-upfor-${today}-lunch`).textContent).toMatch(/^Up for lunch · TodayRemove$/);
    expect(screen.getByTestId(`my-vibe-upfor-${tomorrow}-coffee`).textContent).toMatch(/^Up for coffee · TomorrowRemove$/);
    await waitFor(() => expect(screen.getByTestId("my-vibe-home-5").textContent).toMatch(/Eating at home · Tomorrow · Roommates can ask/));
    expect(screen.queryByTestId("my-vibe-set-hungry")).toBeNull();
    fireEvent.click(screen.getByTestId(`my-vibe-upfor-${tomorrow}-coffee-remove`));
    await waitFor(() => expect(api.clearUpFor).toHaveBeenCalledWith("coffee", tomorrow));
    fireEvent.click(screen.getByTestId(`my-vibe-upfor-${today}-lunch-remove`));
    await waitFor(() => expect(api.clearUpFor).toHaveBeenCalledWith("lunch", null));
    fireEvent.click(screen.getByTestId("my-vibe-home-5-remove"));
    await waitFor(() => expect(api.deleteSocialPlan).toHaveBeenCalledWith("eating_plan", "5"));
  });

  it("Hungry now: pick how long (4 hours to start), then what for (optional): Skip sets plain Hungry now", async () => {
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-hungry"));
    expect(screen.getByTestId("vibe-kind-hungry").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("vibe-hours-4").getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByTestId("vibe-set"));
    expect(screen.getByText("Hungry Now -")).toBeTruthy();
    expect(api.postHungryNow).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("hungry-for-skip"));
    await waitFor(() => expect(api.postHungryNow).toHaveBeenCalledWith(null, 4));
  });

  it("Hungry now for: suggestions fill the box; Done sends it; the row says what for", async () => {
    api.suggestHungryFor.mockResolvedValue({ suggestions: [{ name: "Pizza", kind: "food" }, { name: "Pizza Hut", kind: "restaurant" }] });
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-hungry"));
    fireEvent.click(screen.getByTestId("vibe-hours-8"));
    fireEvent.click(screen.getByTestId("vibe-set"));
    fireEvent.change(screen.getByTestId("hungry-for-input"), { target: { value: "piz" } });
    expect((await screen.findByTestId("hungry-for-suggestion-1")).textContent).toBe("Pizza Hut");
    expect(api.suggestHungryFor).toHaveBeenCalledWith("piz");
    fireEvent.click(screen.getByTestId("hungry-for-suggestion-0"));
    expect(screen.getByTestId("hungry-for-input").value).toBe("Pizza");
    expect(screen.queryByTestId("hungry-for-suggestions")).toBeNull();
    api.getAvailability.mockResolvedValue(avail({ hungry: true, hungry_for: "Pizza" }));
    fireEvent.click(screen.getByTestId("hungry-for-done"));
    await waitFor(() => expect(api.postHungryNow).toHaveBeenCalledWith("Pizza", 8));
    expect((await screen.findByTestId("my-vibe-hungry")).textContent).toMatch(/^Hungry Now - Pizza/);
  });

  describe("Up for coffee + Happy Hour bound 🍸, today (Andre 2026-11-28)", () => {
    function at(hh, mm = 0) {
      const d = new Date();
      d.setHours(hh, mm, 0, 0);
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(d);
    }
    afterEach(() => vi.useRealTimers());

    it("2 PM: today's meals ahead, coffee and Happy Hour are one-tap choices; no day strip", async () => {
      at(14);
      render(<MyVibeCard discover="connects" />);
      expect((await screen.findByTestId("my-vibe-quick-coffee")).textContent).toBe("Up for coffeeSet ›");
      expect(screen.getByTestId("my-vibe-quick-happy_hour").textContent).toBe("Happy Hour bound 🍸Pick ›");
      // Lunch ends at 2 PM: only dinner and late night are still ahead.
      expect(screen.queryByTestId("my-vibe-quick-lunch")).toBeNull();
      expect(screen.getByTestId("my-vibe-quick-dinner").textContent).toBe("Up for dinnerSet ›");
      expect(screen.getByTestId("my-vibe-quick-late")).toBeTruthy();
      expect(screen.queryByTestId("my-vibe-day-1")).toBeNull();
      fireEvent.click(screen.getByTestId("my-vibe-quick-coffee"));
      await waitFor(() => expect(api.postUpFor).toHaveBeenCalledWith("coffee", null));
    });

    it("6 PM: no coffee; 9:05 PM: no Happy Hour either", async () => {
      at(18);
      const first = render(<MyVibeCard discover="connects" />);
      expect(await screen.findByTestId("my-vibe-quick-happy_hour")).toBeTruthy();
      expect(screen.queryByTestId("my-vibe-quick-coffee")).toBeNull();
      first.unmount();
      at(21, 5);
      render(<MyVibeCard discover="connects" />);
      await screen.findByTestId("my-vibe-set-hungry");
      expect(screen.queryByTestId("my-vibe-quick-happy_hour")).toBeNull();
      expect(screen.queryByTestId("my-vibe-quick-coffee")).toBeNull();
    });

    it("Happy Hour: a Menuply restaurant links by id; the row names it; Change can take the place off", async () => {
      at(16);
      render(<MyVibeCard discover="connects" />);
      fireEvent.click(await screen.findByTestId("my-vibe-quick-happy_hour"));
      expect(screen.getByText("Where? Optional. Your Connects see it.")).toBeTruthy();
      fireEvent.change(screen.getByTestId("my-vibe-hh-search"), { target: { value: "pho" } });
      api.getAvailability.mockResolvedValue(avail({ up_for: [{ date: today, window: "happy_hour", place: { name: "Pho House", restaurant_id: 3 } }] }));
      fireEvent.click(await screen.findByTestId("my-vibe-hh-place-3"));
      await waitFor(() => expect(api.postHappyHour).toHaveBeenCalledWith({ name: "Pho House", restaurantId: 3 }));
      expect((await screen.findByTestId(`my-vibe-upfor-${today}-happy_hour`)).textContent).toMatch(/^Happy Hour bound 🍸 · Pho House · TodayChangeRemove$/);
      fireEvent.click(screen.getByTestId(`my-vibe-upfor-change-${today}-happy_hour`));
      expect(screen.getByTestId("my-vibe-hh-search").value).toBe("Pho House");
      fireEvent.click(screen.getByTestId("my-vibe-hh-no-place"));
      await waitFor(() => expect(api.postHappyHour).toHaveBeenLastCalledWith(null));
    });

    it("Happy Hour: a bar not on Menuply is the typed name; or no place", async () => {
      at(16);
      render(<MyVibeCard discover="connects" />);
      fireEvent.click(await screen.findByTestId("my-vibe-quick-happy_hour"));
      fireEvent.change(screen.getByTestId("my-vibe-hh-search"), { target: { value: "The  Varnish " } });
      expect((await screen.findByTestId("my-vibe-hh-place-typed")).textContent).toMatch(/Use “The Varnish”Not on Menuply yet/);
      fireEvent.click(screen.getByTestId("my-vibe-hh-place-typed"));
      await waitFor(() => expect(api.postHappyHour).toHaveBeenCalledWith({ name: "The Varnish", restaurantId: null }));
    });
  });

  it("Eating at home: Just me saves straight away; others see the safety note first", async () => {
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-home"));
    fireEvent.click(screen.getByTestId("my-vibe-home-meal-dinner"));
    fireEvent.click(screen.getByTestId("my-vibe-home-who-just-me"));
    await waitFor(() =>
      expect(api.createSocialPlan).toHaveBeenCalledWith(expect.objectContaining({ at_home: true, who: "just_me", window: "dinner", date: today }))
    );
    fireEvent.click(screen.getByTestId("my-vibe-set-home"));
    fireEvent.click(screen.getByTestId("my-vibe-home-meal-lunch"));
    fireEvent.click(await screen.findByTestId("my-vibe-home-who-7"));
    expect(screen.getByTestId("my-vibe-home-warning").textContent).toMatch(/Roommates can ask to join you at home\. Only say yes to people you know and trust/);
    fireEvent.click(screen.getByTestId("my-vibe-home-confirm"));
    await waitFor(() =>
      expect(api.createSocialPlan).toHaveBeenLastCalledWith(expect.objectContaining({ at_home: true, who: "ask", window: "lunch", circle_id: 7 }))
    );
  });

  it("Hungry now (Skip what for); Pause offers the five lengths; paused shows Turn back on", async () => {
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-hungry"));
    fireEvent.click(screen.getByTestId("vibe-set"));
    fireEvent.click(screen.getByTestId("hungry-for-skip"));
    await waitFor(() => expect(api.postHungryNow).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByTestId("hungry-for-sheet")).toBeNull());
    fireEvent.click(screen.getByTestId("availability-pause"));
    api.getAvailability.mockResolvedValue({ availability: { available: false, paused_forever: true, hungry: false, up_for: [] } });
    fireEvent.click(screen.getByTestId("availability-pause-forever"));
    await waitFor(() => expect(api.setAvailability).toHaveBeenCalledWith({ pause: "forever" }));
    expect(await screen.findByTestId("availability-resume")).toBeTruthy();
    expect(screen.getByTestId("availability-current").textContent).toBe("Paused until you turn it back on");
  });

  it("a custom vibe CK blocks shows Ask for review (2026-11-23, plan 73 PM1b)", async () => {
    api.setRightNowVibe.mockRejectedValueOnce(
      Object.assign(new Error("That can't be a vibe."), { status: 400, payload: { code: "custom_vibe_hateful" } })
    );
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-custom"));
    fireEvent.change(screen.getByTestId("vibe-custom-input"), { target: { value: "flame retardant demo" } });
    fireEvent.click(screen.getByTestId("vibe-set"));
    expect((await screen.findByTestId("availability-error")).textContent).toBe("That can't be a vibe.");
    expect(screen.getByTestId("ask-for-review")).toBeTruthy();
  });

  it("a form error on a custom vibe has no Ask for review", async () => {
    api.setRightNowVibe.mockRejectedValueOnce(
      Object.assign(new Error("Keep it to 80 characters."), { status: 400, payload: { code: "custom_vibe_too_long" } })
    );
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-custom"));
    fireEvent.change(screen.getByTestId("vibe-custom-input"), { target: { value: "tacos" } });
    fireEvent.click(screen.getByTestId("vibe-set"));
    await screen.findByTestId("availability-error");
    expect(screen.queryByTestId("ask-for-review")).toBeNull();
  });

  it("write your own vibe (≤ 80), 2/4/8 hours; Change opens my words; Remove clears it", async () => {
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-custom"));
    expect(screen.getByTestId("vibe-custom-input").getAttribute("maxLength")).toBe("80");
    expect(screen.getByTestId("vibe-set").disabled).toBe(true);
    fireEvent.change(screen.getByTestId("vibe-custom-input"), { target: { value: "  Up for   tacos " } });
    expect(screen.getByTestId("vibe-custom-count").textContent).toBe("17/80");
    fireEvent.click(screen.getByTestId("vibe-hours-2"));
    const until = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    api.getAvailability.mockResolvedValue(avail({ active_vibe: { kind: "custom", label: "Up for tacos", until } }));
    fireEvent.click(screen.getByTestId("vibe-set"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: "custom", hours: 2, text: "Up for tacos" }));
    expect((await screen.findByTestId("my-vibe-custom")).textContent).toMatch(/^“Up for tacos”until .*ChangeRemove$/);
    fireEvent.click(screen.getByTestId("my-vibe-custom-change"));
    expect(screen.getByTestId("vibe-custom-input").value).toBe("Up for tacos");
    fireEvent.click(screen.getByTestId("vibe-cancel"));
    api.getAvailability.mockResolvedValue(avail());
    fireEvent.click(screen.getByTestId("my-vibe-custom-remove"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenLastCalledWith({ kind: null }));
  });

  it("✨ Feeling Social: one at a time (says what it replaces), timed, with Change and Remove", async () => {
    api.getAvailability.mockResolvedValue(avail({ active_vibe: { kind: "custom", label: "Boba run", until: null } }));
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-social"));
    expect(screen.getByText("Ends by itself. Replaces “Boba run”.")).toBeTruthy();
    api.getAvailability.mockResolvedValue(avail({ feeling_social: true, active_vibe: { kind: "feeling_social", label: "Feeling Social", until: new Date(Date.now() + 3600e3).toISOString() } }));
    fireEvent.click(screen.getByTestId("vibe-set"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: "feeling_social", hours: 4 }));
    expect((await screen.findByTestId("my-vibe-social")).textContent).toMatch(/^✨ Feeling Socialuntil .*ChangeRemove$/);
    expect(screen.queryByTestId("my-vibe-set-social")).toBeNull();
    fireEvent.click(screen.getByTestId("my-vibe-social-remove"));
    await waitFor(() => expect(api.setAvailability).toHaveBeenCalledWith({ feeling_social: false }));
  });

  it("minors: privacy says Connects only and locks the wider choices (Andre 2026-11-18)", async () => {
    api.getConsumerProfile.mockResolvedValueOnce({ profile: { discoverability: "anyone", search_vibe_audience: "everyone", minor_connects_only: true } });
    render(<MyVibeCard discover={null} />);
    fireEvent.click(screen.getByTestId("vibe-who-sees"));
    expect((await screen.findByTestId("discover-minor-note")).textContent).toBe("You’re under 18, so only your Connects can find you or see your vibe.");
    expect(screen.getByTestId("discover-connects").getAttribute("aria-checked")).toBe("true");
    for (const l of ["connects_of_connects", "everyone"]) expect(screen.getByTestId(`discover-${l}`).disabled).toBe(true);
    expect(screen.getByTestId("discover-hidden").disabled).toBe(false);
  });

  it("Who can find you shows the level and opens discoverability; Hidden says so", async () => {
    const onDiscover = vi.fn();
    render(<MyVibeCard discover={null} onDiscover={onDiscover} />);
    fireEvent.click(screen.getByTestId("vibe-who-sees"));
    fireEvent.click(await screen.findByTestId("discover-hidden"));
    await waitFor(() => expect(onDiscover).toHaveBeenCalledWith("hidden"));
    expect(api.updateConsumerProfile).toHaveBeenCalledWith({ discoverability: "nobody" });
    expect(screen.getByTestId("availability-status").textContent).toMatch(/You’re Hidden/);
  });
});

// Andre 2026-12-31: ".edu Verified Users Only", between Connects of Connects and Everyone.
describe("MyVibeCard: .edu Verified Users Only", () => {
  const profile = (edu, over = {}) => ({ profile: { discoverability: "anyone", search_vibe_audience: "connects", edu_discoverability: edu, ...over } });
  const open = async (data) => {
    api.getConsumerProfile.mockResolvedValueOnce(data);
    render(<MyVibeCard discover={null} />);
    fireEvent.click(screen.getByTestId("vibe-who-sees"));
    await screen.findByTestId("discover-connects");
  };

  it("is not shown while the server does not offer it", async () => {
    await open(profile({ offered: false, active: true }));
    expect(screen.queryByTestId("discover-edu")).toBeNull();
  });

  it("unverified: shown in place with a prompt; choosing it sends a link and saves nothing", async () => {
    await open(profile({ offered: true, active: false, expired: false }));
    const levels = screen.getAllByRole("radio").map((b) => b.getAttribute("data-testid"));
    expect(levels).toEqual(["discover-hidden", "discover-connects", "discover-connects_of_connects", "discover-edu", "discover-everyone"]);
    expect(screen.getByTestId("discover-edu-status").textContent).toBe("Verify your .edu email to choose this.");
    fireEvent.click(screen.getByTestId("discover-edu"));
    fireEvent.change(screen.getByTestId("discover-edu-email"), { target: { value: " me@school.edu " } });
    fireEvent.click(screen.getByTestId("discover-edu-send"));
    await screen.findByTestId("discover-edu-sent");
    expect(api.sendEduVerification).toHaveBeenCalledWith("me@school.edu");
    expect(api.updateSearchVibeAudience).not.toHaveBeenCalled();
  });

  it("expired: says so", async () => {
    await open(profile({ offered: true, active: false, expired: true }));
    expect(screen.getByTestId("discover-edu-status").textContent).toMatch(/^Expired\./);
  });

  it("actively verified: selects it", async () => {
    await open(profile({ offered: true, active: true, expires_at: "2027-06-15T12:00:00Z" }));
    expect(screen.getByTestId("discover-edu-status").textContent).toBe("Verified until Jun 15, 2027");
    fireEvent.click(screen.getByTestId("discover-edu"));
    await waitFor(() => expect(api.updateSearchVibeAudience).toHaveBeenCalledWith("edu"));
    expect(screen.queryByTestId("discover-edu-verify")).toBeNull();
    expect(screen.queryByTestId("discover-edu-renew")).toBeNull();
  });

  it("lapsed: says only Connects can find them; tapping My Connects again chooses it", async () => {
    await open(profile({ offered: true, active: false, expired: true, connects_only: true }));
    expect(screen.getByTestId("discover-edu-hold")).toBeTruthy();
    fireEvent.click(screen.getByTestId("discover-connects"));
    await waitFor(() => expect(api.updateSearchVibeAudience).toHaveBeenCalledWith("connects"));
    await waitFor(() => expect(screen.queryByTestId("discover-edu-hold")).toBeNull());
  });

  it("offers renewal in the last 30 days only", async () => {
    await open(profile({ offered: true, active: true, expires_at: new Date(Date.now() + 10 * 86400e3).toISOString() }));
    fireEvent.click(screen.getByTestId("discover-edu-renew"));
    expect(screen.getByTestId("discover-edu-email")).toBeTruthy();
  });

  it("under 18: locked like the other wider levels", async () => {
    await open(profile({ offered: true, active: true }, { minor_connects_only: true }));
    expect(screen.getByTestId("discover-edu").disabled).toBe(true);
  });
});

// 2026-11-28 (plan 79, web follows the app): 😋 Treat me / 🙌 My treat.
describe("MyVibeCard: Treat me / My treat", () => {
  it("both are choices with their notes; picking one sets it for the hours picked; listed with Change and Remove", async () => {
    render(<MyVibeCard discover="connects" />);
    expect((await screen.findByTestId("my-vibe-set-treat_me")).textContent).toMatch(/😋 Treat meOpen to someone treating me to a meal/);
    expect(screen.getByTestId("my-vibe-set-my_treat").textContent).toMatch(/🙌 My treatOpen to treating someone to a meal/);
    fireEvent.click(screen.getByTestId("my-vibe-set-my_treat"));
    expect(screen.getByTestId("vibe-kind-my_treat").textContent).toMatch(/🙌 My treat/);
    fireEvent.click(screen.getByTestId("vibe-hours-8"));
    api.getAvailability.mockResolvedValue(avail({ treat_vibe: "my_treat", active_vibe: { kind: "my_treat", label: "🙌 My treat", until: new Date(Date.now() + 3600e3).toISOString() } }));
    fireEvent.click(screen.getByTestId("vibe-set"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: "my_treat", hours: 8 }));
    expect((await screen.findByTestId("my-vibe-my_treat")).textContent).toMatch(/^🙌 My treatuntil .*ChangeRemove$/);
    expect(screen.queryByTestId("my-vibe-set-my_treat")).toBeNull();
    expect(screen.getByTestId("my-vibe-set-treat_me")).toBeTruthy();
    fireEvent.click(screen.getByTestId("my-vibe-my_treat-remove"));
    await waitFor(() => expect(api.setRightNowVibe).toHaveBeenCalledWith({ kind: null }));
  });
});

// 2026-12-05 (Andre: "make sure My Vibe status updates without delay").
describe("MyVibeCard: no delay", () => {
  it("a vibe shows on the click, before the server answers; a failed save puts it back", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const morning = new Date();
    morning.setHours(9, 0, 0, 0); // coffee is offered until 5 PM
    vi.setSystemTime(morning);
    try {
      let fail;
      api.postUpFor.mockImplementationOnce(() => new Promise((_, reject) => (fail = reject)));
      render(<MyVibeCard discover="connects" />);
      fireEvent.click(await screen.findByTestId("my-vibe-quick-coffee"));
      expect(screen.getByTestId(`my-vibe-upfor-${today}-coffee`)).toBeTruthy();
      fail(new Error("Try again."));
      expect(await screen.findByTestId("availability-error")).toBeTruthy();
      expect(screen.queryByTestId(`my-vibe-upfor-${today}-coffee`)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it("the saved answer shows without waiting for the plans list", async () => {
    render(<MyVibeCard discover="connects" />);
    fireEvent.click(await screen.findByTestId("my-vibe-set-treat_me"));
    api.listMySocialPlans.mockImplementation(() => new Promise(() => {}));
    api.setRightNowVibe.mockResolvedValueOnce(avail({ treat_vibe: "treat_me", active_vibe: { kind: "treat_me", label: "😋 Treat me", until: new Date(Date.now() + 3600e3).toISOString() } }));
    fireEvent.click(screen.getByTestId("vibe-set"));
    expect(screen.getByTestId("my-vibe-treat_me")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("Saving…")).toBeNull());
  });
});
