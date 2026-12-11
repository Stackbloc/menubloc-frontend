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
let homeFails = false;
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
vi.mock("../../myMenuply/ConnectsNowSection.jsx", () => ({ default: () => null }));
vi.mock("../../myMenuply/SocialPlanActionButton.jsx", () => ({ default: ({ testId, plan }) => <button data-testid={testId}>{plan.action === "ask" ? "Ask to Join" : "Join"}</button> }));
vi.mock("../../../../lib/consumerApi.js", () => ({
  getConnectsHome: vi.fn(async () => {
    if (homeFails) throw new Error("flag off");
    return home;
  }),
  getMeetSomeoneNew: vi.fn(async () => meet),
  listConnections: async () => ({ accepted: [], pending_incoming: [], pending_outgoing: [] }),
  acceptConnection: vi.fn(),
  declineConnection: vi.fn(),
  removeConnection: vi.fn(),
}));

import FeedConnectsDashboardPage from "../FeedConnectsDashboardPage.jsx";
import FeedMyConnectsPage from "../FeedMyConnectsPage.jsx";
import { MY_CONNECTS_ROWS } from "../connectsShared.js";
import FeedMeetSomeoneNewPage from "../FeedMeetSomeoneNewPage.jsx";

const Where = () => <span data-testid="where">{useLocation().pathname + useLocation().search}</span>;
const app = (path = "/feed/connects") =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/feed/connects" element={<FeedConnectsDashboardPage />} />
        <Route path="/feed/connects/my" element={<FeedMyConnectsPage />} />
        <Route path="/feed/connects/meet-new" element={<FeedMeetSomeoneNewPage />} />
        <Route path="*" element={<Where />} />
      </Routes>
      <Where />
    </MemoryRouter>
  );
beforeEach(() => {
  home = HOME();
  meet = { ok: true, count: 1, people: [{ user_id: 21, name: "Nora", avatar_url: null, kind: "custom", label: "Boba run" }] };
  homeFails = false;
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
  it("wording: 'Open for lunch' displays 'Down for lunch'; On the Way is OTW; never generic 'Available'/'Open' text for a vibe", async () => {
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
    expect(screen.getByTestId("whos-available-4").getAttribute("aria-label")).toBe("Kevin, Down for lunch");
    expect(screen.getByTestId("tile-availability").textContent).toContain("Down for lunch");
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
  it("Who's Available is a swipe pager: six per page, dots, prev/next; no 'See all' anywhere; the eating section says More; the late tab reads Late night", async () => {
    home.whos_available = {
      count: 100,
      people: Array.from({ length: 14 }, (_, i) => ({ user_id: 100 + i, name: `Pat${i}`, short_name: `Pat${i}`, kind: "custom", label: "Boba run", short_label: "Boba run" })),
    };
    app();
    expect(await screen.findByTestId("whos-available-pager")).toBeTruthy();
    expect(screen.getByTestId("whos-available-count").textContent).toBe("100"); // the total, not 14
    for (const i of [0, 1, 2]) expect(screen.getByTestId(`whos-available-dot-${i}`)).toBeTruthy(); // 14 people = 3 pages
    expect(screen.getByTestId("whos-available-pager").getAttribute("aria-label")).toBe("Connects with a vibe, page 1 of 3");
    expect(screen.getByTestId("whos-available-prev").disabled).toBe(true);
    expect(screen.getByTestId("whos-available-next").disabled).toBe(false);
    fireEvent.click(screen.getByTestId("whos-available-next"));
    await waitFor(() => expect(screen.getByTestId("whos-available-pager").getAttribute("aria-label")).toBe("Connects with a vibe, page 2 of 3"));
    expect(document.body.textContent).not.toMatch(/See all/i);
    expect(screen.queryByTestId("whos-available-all")).toBeNull();
    expect(screen.getByTestId("connects-meals-late").textContent).toBe("Late night");
  });
  it("My Vibe shows the smiling face while a vibe is on", async () => {
    home.tiles.availability = { status: "vibe", line: "Boba run" };
    app();
    expect((await screen.findByTestId("tile-availability-icon")).textContent).toContain("🙂");
  });
  it("empty: nobody with a vibe → the message and a 0 badge", async () => {
    home.whos_available = { count: 0, people: [] };
    app();
    expect((await screen.findByTestId("whos-available-empty")).textContent).toContain("No Connects have set a vibe for this mealtime yet.");
    expect(screen.getByTestId("whos-available-count").textContent).toContain("0");
  });
  it("What Your Connects Are Eating: headline per design, Join (existing button), See all", async () => {
    app();
    expect(await screen.findByText("Jessica is planning to eat at Chipotle")).toBeTruthy();
    expect(screen.getByTestId("open-plan-join-9").textContent).toContain("Join");
    expect(screen.getByTestId("connects-open-plans-all").getAttribute("href")).toBe("/feed/connects/eating");
    expect(screen.getByTestId("connects-open-plans-all").textContent).toContain("More");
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
    expect((await screen.findByTestId("meet-new-empty")).textContent).toContain("No new people are available for this mealtime yet.");
  });
});

describe("My Connects (website)", () => {
  it("six rows in order, My Circles → the existing Circles page", async () => {
    app("/feed/connects/my");
    await screen.findByTestId("my-connects-page");
    expect(MY_CONNECTS_ROWS.map((r) => r.key)).toEqual(["summary", "circles", "eating", "invite", "discover", "know"]);
    expect(screen.getByTestId("my-connects-circles").getAttribute("href")).toBe("/account/dining-crews");
    expect(screen.getByTestId("my-connects-circles").textContent).toContain("My Circles");
  });
});
