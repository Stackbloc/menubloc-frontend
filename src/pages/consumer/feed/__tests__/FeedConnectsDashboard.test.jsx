/* @vitest-environment jsdom */

/**
 * R-027 Connects dashboard on the website (parity with the app): order, Who's Available (total badge, actual vibe,
 * Invite, empty state), What Your Connects Are Eating (Join via the existing plan button), My Connects (Circles
 * moved here, in order), Meet Someone New (last row, own page, empty message), and the fallback to the earlier page.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";

let home;
let meet;
let all;
let homeFails = false;
let connectionsAccepted = [];
const HOME = () => ({
  ok: true,
  window: { key: "lunch" },
  days: ["2026-12-11", "2026-12-12", "2026-12-13"].map((d, i) => ({ date: d, has_plans: i === 0 })),
  tiles: { my_plans: { upcoming: 1 }, invites: { pending: 2 }, availability: { status: "none", line: "No vibe set" } },
  whos_available: {
    count: 8,
    people: [
      { user_id: 2, name: "David", avatar_url: null, kind: "hungry", label: "Hungry now" },
      { user_id: 3, name: "Jessica", avatar_url: null, kind: "feeling_social", label: "Feeling Social" },
    ],
  },
  open_plans: [{ source: "eating_plan", ref: "9", title: "Lunch", date: "2026-12-11", time: "12:30", place_name: "Chipotle", organizer: { user_id: 3, name: "Jessica" }, action: "join" }],
});
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../../lib/useFeedShellDesktop.js", () => ({ useFeedShellDesktop: () => false }));
vi.mock("../../../../components/InviteToEatModal.jsx", () => ({ default: (p) => <div data-testid="invite-modal">{`${p.sendInAppTo.userId}|${p.initialInviteeName}|${p.restaurantName}|${p.placeOpen}`}</div> }));
vi.mock("../../myMenuply/ConnectsNowSection.jsx", () => ({ default: () => null }));
vi.mock("../../myMenuply/SocialPlanActionButton.jsx", () => ({ default: ({ testId, plan }) => <button data-testid={testId}>{plan.action === "ask" ? "Ask to Join" : "Join"}</button> }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getConnectsHome: vi.fn(async () => {
    if (homeFails) throw new Error("flag off");
    return home;
  }),
  getMeetSomeoneNew: vi.fn(async () => meet),
  getWhosAvailableAll: vi.fn(async (q) => (q?.window === "lunch" ? all : { ok: true, window: { key: q?.window }, whos_available: { count: 0, people: [] } })),
  listConnections: async () => ({ accepted: connectionsAccepted, pending_incoming: [], pending_outgoing: [] }),
  acceptConnection: vi.fn(),
  declineConnection: vi.fn(),
  removeConnection: vi.fn(),
}));

import FeedConnectsDashboardPage from "../FeedConnectsDashboardPage.jsx";
import FeedMyConnectsPage from "../FeedMyConnectsPage.jsx";
import { MY_CONNECTS_ROWS } from "../connectsShared.js";
import FeedMeetSomeoneNewPage from "../FeedMeetSomeoneNewPage.jsx";
import FeedWhosAvailablePage from "../FeedWhosAvailablePage.jsx";

const Where = () => <span data-testid="where">{useLocation().pathname + useLocation().search}</span>;
const app = (path = "/feed/connects") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/feed/connects" element={<FeedConnectsDashboardPage />} />
        <Route path="/feed/connects/my" element={<FeedMyConnectsPage />} />
        <Route path="/feed/connects/meet-new" element={<FeedMeetSomeoneNewPage />} />
        <Route path="/feed/connects/available" element={<FeedWhosAvailablePage />} />
        <Route path="*" element={<Where />} />
      </Routes>
      <Where />
    </MemoryRouter>
  );
beforeEach(() => {
  home = HOME();
  meet = { ok: true, count: 1, people: [{ user_id: 21, name: "Nora", avatar_url: null, kind: "custom", label: "Boba run" }] };
  homeFails = false;
  connectionsAccepted = [];
});

describe("Socialize tile count", () => {
  it("shows the Connects icon and the number on one line; Find Connects at zero", async () => {
    connectionsAccepted = [{ id: 1 }, { id: 2 }, { id: 3 }];
    const { unmount } = app();
    const count = await screen.findByTestId("tile-my-connects-count");
    expect(count.textContent).toContain("3");
    expect(screen.getByTestId("tile-my-connects").textContent).toContain("Socialize");
    expect(screen.getByTestId("tile-my-connects").getAttribute("aria-label")).toBe("Socialize: 3 Connects");
    expect(screen.getByTestId("tile-my-connects").textContent).not.toContain("Connects");
    unmount();
    connectionsAccepted = [];
    app();
    await screen.findByTestId("whos-available");
    expect(await screen.findByText("Find Connects")).toBeTruthy();
    expect(screen.queryByTestId("tile-my-connects-count")).toBeNull();
  });
});

describe("Connects dashboard (website)", () => {
  it("order: tiles → days → meals → Who's Available → What Your Connects Are Eating → Meet Someone New", async () => {
    app();
    await screen.findByTestId("whos-available");
    const html = document.body.innerHTML;
    const at = (id) => html.indexOf(`data-testid="${id}"`);
    const order = ["connects-quick-invite", "connects-tiles", "connects-days", "connects-meals", "whos-available", "connects-open-plans", "connects-meet-new"].map(at);
    expect(order.every((n) => n >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(screen.queryByText("My circles")).toBeNull();
    expect(screen.queryByText("Active Plans")).toBeNull();
    expect(screen.queryByText("All Connects")).toBeNull();
  });
  it("Who's Available: badge is the TOTAL (8); two single-line rows with short name + short vibe; no Invite, no chevron; the whole card is the profile link", async () => {
    home.whos_available.people[0] = { user_id: 2, name: "Christopher", short_name: "Christ.", kind: "custom", label: "Anyone want to grab a really long dinner tonight?", short_label: "Dinner" };
    app();
    expect((await screen.findByTestId("whos-available-count")).textContent).toContain("8");
    expect(screen.getByTestId("whos-available-name-2").textContent).toBe("Christ.");
    expect(screen.getByTestId("whos-available-vibe-2").textContent).toBe("Dinner");
    expect(screen.getByTestId("whos-available-vibe-3").textContent).toBe("Feeling social"); // older server: full label, still one line
    // One line each: nowrap + clip (never an ellipsis), whole card is one link to the existing profile.
    for (const k of ["name", "vibe"]) {
      const st = screen.getByTestId(`whos-available-${k}-2`).style;
      expect(st.whiteSpace).toBe("nowrap");
      expect(st.textOverflow).toBe("clip");
    }
    const card = screen.getByTestId("whos-available-2");
    expect(card.tagName).toBe("A");
    expect(card.getAttribute("href")).toBe("/account/connections/2");
    expect(card.getAttribute("aria-label")).toBe("Christopher, Anyone want to grab a really long dinner tonight?");
    expect(card.style.height).toBe("96px");
    expect(screen.getByTestId("whos-available-3").style.height).toBe("96px"); // identical dimensions
    expect(screen.getByTestId("whos-available").textContent).not.toContain("Invite"); // (Quick Invite is elsewhere)
    expect(screen.queryByText("Available")).toBeNull();
    expect(card.textContent).not.toContain("›");
  });
  it("wording: 'Open for lunch' displays 'Up for lunch'; On the Way is OTW; never generic 'Available'/'Open' text for a vibe", async () => {
    home.tiles.availability = { status: "up_for", line: "Open for lunch" };
    home.whos_available = {
      count: 2,
      people: [
        { user_id: 4, name: "Kevin", short_name: "Kevin", kind: "up_for", label: "Open for lunch", short_label: "Lunch" },
        { user_id: 8, name: "Marcus", short_name: "Marcus", kind: "on_the_way", label: "🚶 OTW to try Birria", short_label: "OTW" },
      ],
    };
    app();
    expect((await screen.findByTestId("whos-available-vibe-8")).textContent).toBe("OTW");
    expect(screen.getByTestId("whos-available-4").getAttribute("aria-label")).toBe("Kevin, Up for lunch");
    expect(screen.getByTestId("tile-availability").textContent).toContain("Up for lunch");
    expect(screen.getByTestId("whos-available-count").getAttribute("aria-label")).toBe("2 with a vibe on");
    const text = document.body.textContent;
    expect(text).not.toContain("Open for");
    expect(text).not.toContain("Open to eat");
    expect(screen.queryByText("Available")).toBeNull();
  });
  it("Who's Available follows the meal tab: section, count badge and vibe text take the picked meal's colors; cards stay white", async () => {
    app();
    const panel = await screen.findByTestId("whos-available");
    const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
    expect(panel.style.background).toBe(rgb("#e8f5e3")); // Lunch (picked)
    for (const [key, soft, color] of [["dinner", "#e7eefc", "#1d4fbf"], ["late", "#f1eafd", "#6b2bc9"], ["breakfast", "#fdf1e1", "#9a4a07"]]) {
      fireEvent.click(screen.getByTestId(`connects-meals-${key}`));
      await waitFor(() => expect(screen.getByTestId("whos-available").style.background).toBe(rgb(soft)));
      expect(screen.getByTestId("whos-available-count").style.background).toBe(rgb(color));
            expect(screen.getByTestId("whos-available-vibe-3").style.color).toBe(rgb(color));
      expect(screen.getByTestId("whos-available-3").style.background).toBe("rgb(255, 255, 255)");
    }
  });
  it("Meet Someone New takes the picked meal's colors too", async () => {
    app("/feed/connects/meet-new?meal=dinner");
    const panel = await screen.findByTestId("meet-new-panel");
    expect(panel.style.background).toBe("rgb(231, 238, 252)"); // Dinner soft
  });
  it("Who's Available: first six + More (carrying meal); no 'See all'; the eating section says More; the late tab reads Late night", async () => {
    home.whos_available = {
      count: 100,
      people: Array.from({ length: 8 }, (_, i) => ({ user_id: 100 + i, name: `Pat${i}`, short_name: `Pat${i}`, kind: "custom", label: "Boba run", short_label: "Boba run" })),
    };
    app();
    expect((await screen.findByTestId("whos-available-all")).getAttribute("href")).toBe("/feed/connects/available?meal=lunch");
    expect(screen.getByTestId("whos-available-count").textContent).toBe("100"); // the total, not the cards
    expect(screen.getByTestId("whos-available-105")).toBeTruthy();
    expect(screen.queryByTestId("whos-available-106")).toBeNull();
    expect(screen.queryByTestId("whos-available-pager")).toBeNull();
    expect(document.body.textContent).not.toMatch(/See all/i);
    expect(screen.getByTestId("connects-meals-late").textContent).toBe("Late night");
  });
  it("a card with an empty short label (just up for this meal) is the profile alone; six or fewer has no More link", async () => {
    home.whos_available = { count: 1, people: [{ user_id: 4, name: "Kevin", short_name: "Kevin", kind: "up_for", label: "Up for lunch", short_label: "" }] };
    app();
    expect((await screen.findByTestId("whos-available-4")).getAttribute("href")).toBe("/account/connections/4");
    expect(screen.queryByTestId("whos-available-vibe-4")).toBeNull();
    expect(screen.queryByTestId("whos-available-all")).toBeNull();
  });
  it("View all page: everyone with details; On the Way links the restaurant and its address; plain statuses are the profile alone; Show more", async () => {
    all = {
      ok: true,
      window: { key: "lunch" },
      whos_available: {
        count: 33,
        people: [
          { user_id: 8, name: "Marcus", kind: "on_the_way", label: "OTW", short_label: "OTW", on_the_way: { id: 5, restaurant_id: 77, restaurant_name: "Casa Verde", item_name: "Birria", address: "1 Main St, Los Angeles, CA", join: "ask" } },
          { user_id: 9, name: "Kevin", kind: "up_for", label: "Up for lunch", short_label: "", vibes: [{ kind: "up_for", label: "Up for lunch · Tacos · “patio?”", until: null }] },
          ...Array.from({ length: 31 }, (_, i) => ({ user_id: 200 + i, name: `Pat${i}`, kind: "custom", label: "Boba run", short_label: "Boba run" })),
        ],
      },
    };
    app("/feed/connects/available?meal=lunch");
    // The whole day, every meal in its own block, with cravings and notes (Andre 2026-12-26).
    expect((await screen.findByTestId("who-available-meal-lunch")).textContent).toContain("33");
    // Same design as What Your Connects Are Eating: total + meal chips; a meal with nobody is left out.
    expect(screen.getByTestId("who-available-chip-lunch").textContent).toBe("Lunch 33");
    for (const key of ["breakfast", "dinner", "late"]) expect(screen.queryByTestId(`who-available-meal-${key}`)).toBeNull();
    expect(screen.getByTestId("otw-place-5").getAttribute("href")).toBe("/restaurants/77");
    expect(screen.getByTestId("who-available-address-8").getAttribute("href")).toContain("google.com/maps");
    expect(screen.getByTestId("who-available-vibe-9").textContent).toContain("Tacos · “patio?”");
    expect(screen.getByTestId("who-available-profile-9").getAttribute("href")).toBe("/account/connections/9");
    // Invite, not Ask: nobody here has a plan yet. It opens the site's own invite window for that person.
    expect(screen.getByTestId("who-available-invite-9").textContent).toBe("Invite");
    expect(screen.queryByTestId("invite-modal")).toBeNull();
    fireEvent.click(screen.getByTestId("who-available-invite-9"));
    expect(screen.getByTestId("invite-modal").textContent).toMatch(/^9\|/);
    expect(screen.queryByTestId("who-available-row-230")).toBeNull();
    fireEvent.click(screen.getByTestId("who-available-more-lunch"));
    expect(screen.getByTestId("who-available-row-230")).toBeTruthy();
  });
  it("My Vibe shows the smiling face while a vibe is on", async () => {
    home.tiles.availability = { status: "vibe", line: "Boba run" };
    app();
    expect((await screen.findByTestId("tile-availability-icon")).textContent).toContain("🙂");
  });
  it("empty: nobody with a vibe → the message only, no 0 badge", async () => {
    home.whos_available = { count: 0, people: [] };
    app();
    expect((await screen.findByTestId("whos-available-empty")).textContent).toContain("No Connects have set a vibe for this mealtime yet.");
    expect(screen.queryByTestId("whos-available-count")).toBeNull();
  });
  it("What Your Connects Are Eating: headline per design, Join (existing button), See all", async () => {
    app();
    expect(await screen.findByText("Jessica · Chipotle")).toBeTruthy(); // short here; the sentence is on the More page
    expect(document.body.textContent).not.toContain("is planning to eat at");
    expect(screen.getByTestId("open-plan-join-9").textContent).toContain("Join");
    // More opens on the picked meal (Andre 2026-12-15).
    expect(screen.getByTestId("connects-open-plans-all").getAttribute("href")).toBe("/feed/connects/eating?meal=lunch");
    expect(screen.getByTestId("connects-open-plans-all").textContent).toContain("More");
  });
  it("What I'm Eating posts follow the joinable plans, in the server's order (video last)", async () => {
    home.eating_posts = [
      { id: 71, user_id: 2, name: "Maya", food_name: "Tacos", place_name: "Casa Verde", photo_url: "https://cdn.test/a.jpg", video_url: null },
      { id: 72, user_id: 4, name: "Kevin", food_name: "Ramen", place_name: null, at_home: true, photo_url: null, video_url: "https://cdn.test/v.mp4" },
    ];
    app();
    const first = await screen.findByTestId("eating-post-71");
    const html = document.body.innerHTML;
    const at = (id) => html.indexOf(`data-testid="${id}"`);
    expect(at("open-plan-9")).toBeLessThan(at("eating-post-71"));
    expect(at("eating-post-71")).toBeLessThan(at("eating-post-72"));
    expect(first.getAttribute("href")).toBe("/account/connections/2/what-i-ate");
    expect(first.textContent).toContain("Maya · Tacos");
    expect(screen.getByTestId("eating-post-72").textContent).toContain("Video");
  });
  it("older posts that fill a thin list say their day; each post opens its own day", async () => {
    home.eating_posts = [
      { id: 71, user_id: 2, name: "Maya", food_name: "Tacos", place_name: "Casa Verde", eaten_on: "2026-12-11", day: "2026-12-11", days_ago: 0 },
      { id: 72, user_id: 4, name: "Kevin", food_name: "Ramen", place_name: "Tatsu", eaten_on: "2026-12-10", day: "2026-12-10", days_ago: 1 },
      { id: 73, user_id: 5, name: "Pat", food_name: null, place_name: null, eaten_on: "2026-12-08", day: "2026-12-08", days_ago: 3 },
    ];
    app();
    const today = await screen.findByTestId("eating-post-71");
    expect(today.textContent).not.toContain("Yesterday");
    expect(today.getAttribute("href")).toBe("/account/connections/2/what-i-ate?date=2026-12-11");
    expect(screen.getByTestId("eating-post-72").textContent).toContain("Yesterday · Tatsu");
    expect(screen.getByTestId("eating-post-72").getAttribute("href")).toBe("/account/connections/4/what-i-ate?date=2026-12-10");
    expect(screen.getByTestId("eating-post-73").textContent).toContain("Tuesday");
  });
  it("only posts, no plans: the posts show and the empty message doesn't", async () => {
    home.open_plans = [];
    home.eating_posts = [{ id: 71, user_id: 2, name: "Maya", food_name: "Tacos" }];
    app();
    expect(await screen.findByTestId("eating-post-71")).toBeTruthy();
    expect(screen.queryByTestId("connects-open-plans-empty")).toBeNull();
  });
  it("What Your Connects Are Eating badge: plans plus posts, in Who's Available's style; none when empty", async () => {
    home.eating_posts = [{ id: 71, user_id: 2, name: "Maya", food_name: "Tacos" }];
    const { unmount } = app();
    const badge = await screen.findByTestId("connects-open-plans-count");
    expect(badge.textContent).toBe("2");
    expect(badge.getAttribute("aria-label")).toBe("2 from your Connects");
    const other = screen.getByTestId("whos-available-count");
    expect(badge.style.cssText).toBe(other.style.cssText);
    unmount();
    home.open_plans = [];
    home.eating_posts = [];
    app();
    await screen.findByTestId("connects-open-plans-empty");
    expect(screen.queryByTestId("connects-open-plans-count")).toBeNull();
  });
  it("falls back to the earlier Connects page when the dashboard read isn't available", async () => {
    homeFails = true;
    app();
    expect(await screen.findByTestId("feed-connects-page")).toBeTruthy();
  });
});

describe("Meet Someone New (website)", () => {
  it("row is last, carries meal + day, opens its own page with the same card; Back returns", async () => {
    app();
    const row = await screen.findByTestId("connects-meet-new");
    expect(row.textContent).toContain("Discover new people to eat with.");
    expect(screen.queryByText("Nora")).toBeNull();
    fireEvent.click(screen.getByTestId("connects-meals-dinner"));
    expect(screen.getByTestId("connects-meet-new").getAttribute("href")).toBe("/feed/connects/meet-new?meal=dinner");
    fireEvent.click(screen.getByTestId("connects-meet-new"));
    expect(await screen.findByTestId("whos-available-21")).toBeTruthy();
    expect(screen.getByTestId("whos-available-vibe-21").textContent).toContain("Boba run");
    expect(screen.getByTestId("meet-new-back").getAttribute("href")).toBe("/feed/connects");
  });
  it("empty state message; the row stays", async () => {
    meet = { ok: true, count: 0, people: [] };
    app("/feed/connects/meet-new?meal=lunch");
    expect((await screen.findByTestId("meet-new-empty")).textContent).toContain("No new people are available right now.");
  });
});

describe("My Connects (website)", () => {
  it("six rows in order, Circles tab (Andre 2026-12-20) → the Circles page with My / Public / Private", async () => {
    app("/feed/connects/my");
    await screen.findByTestId("my-connects-page");
    expect(MY_CONNECTS_ROWS.map((r) => r.key)).toEqual(["summary", "circles", "eating", "invite", "discover", "know"]);
    expect(screen.getByTestId("my-connects-circles").getAttribute("href")).toBe("/account/circles");
    expect(screen.getByTestId("my-connects-circles").textContent).toContain("Circles");
    expect(screen.getByTestId("my-connects-circles").textContent).not.toContain("My Circles");
    expect(screen.getByTestId("circles-icon")).toBeTruthy();
  });
});
