/* @vitest-environment jsdom */
/** Public Circles on the website (Andre 2026-12-20): Circles hub, flag gating, forms, governance messages, profile line, icon. */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const state = vi.hoisted(() => ({ flags: { publicCircles: true }, crewsResp: null, crewDetail: null, events: [] }));
const api = vi.hoisted(() => ({
  listDiningCrews: vi.fn(async () => state.crewsResp),
  discoverPublicDiningCrews: vi.fn(async () => ({ cluster_id: 7, crews: [{ id: 3, name: "USC Foodies", description: "Eat", member_count: 4, joined: false }] })),
  createDiningCrew: vi.fn(async () => ({ crew: { id: 9 } })),
  getDiningCrew: vi.fn(async () => ({ crew: state.crewDetail })),
  joinPublicCircle: vi.fn(async () => ({})),
  leavePublicCircle: vi.fn(),
  deleteDiningCrew: vi.fn(),
  updateDiningCrew: vi.fn(),
  removePublicCircleMember: vi.fn(),
  transferPublicCircleAdministration: vi.fn(async () => ({})),
  listPublicCirclesForDiner: vi.fn(async () => ({ memberships: [{ circle_id: 3, name: "USC Foodies", label: "Member of USC Foodies Circle" }] })),
  setPublicCirclesProfileVisibility: vi.fn(async () => ({})),
  getConsumerProfile: vi.fn(async () => ({ profile: { show_public_circles: null } })),
  listPublicCircleEvents: vi.fn(async () => ({ events: state.events })),
  updatePublicCircleEvent: vi.fn(async () => ({})),
  archivePublicCircleEvent: vi.fn(async () => ({})),
  removePublicCircleEventMember: vi.fn(async () => ({})),
}));
vi.mock("../../../../lib/consumerApi.js", () => api);
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false, consumer: { id: 1 } }) }));
vi.mock("../../../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => state.flags }));

import { CirclesHubPage, PublicCirclesPage } from "../CirclesPages.jsx";
import PublicCirclePage from "../PublicCirclePage.jsx";
import { PublicCircleProfileLines } from "../../../../components/circles/PublicCircleProfile.jsx";
import CirclesIcon from "../../../../components/icons/CirclesIcon.jsx";
import { circleErrorMessage, memberOfLabel } from "../circlesShared.js";
import fs from "node:fs";
import { PublicCirclesProfileToggle } from "../../../../components/circles/PublicCircleProfile.jsx";
import { MY_CONNECTS_ROWS } from "../../feed/connectsShared.js";

const at = (el, path = "/") => render(<MemoryRouter initialEntries={[path]}><Routes><Route path="*" element={el} /></Routes></MemoryRouter>);

beforeEach(() => {
  state.flags = { publicCircles: true };
  state.crewsResp = { crews: [
    { id: 3, name: "USC Foodies", visibility: "public", member_count: 4, is_admin: true, viewer_role: "owner" },
    { id: 5, name: "Dinner Crew", visibility: "private", member_count: 2, is_admin: false },
  ] };
  state.crewDetail = { id: 3, name: "USC Foodies", description: "Eat together", visibility: "public", member_count: 2, is_admin: true, viewer_role: "owner", members: [{ user_id: 1, role: "owner", display_name: "Me" }, { user_id: 2, role: "member", display_name: "Sam" }] };
  state.events = [{ id: 11, slug: "usc-game-grp", name: "Game day", description: "Tailgate", event_name: "USC vs UCLA", members: [{ user_id: 2, display_name: "Sam" }] }];
  Object.values(api).forEach((f) => f.mockClear?.());
});

describe("Circles hub (two tabs, as in the app: Andre 2026-12-21)", () => {
  it("Private Circles is the default tab; no My Circles; approved line, Create a Circle, own Private Circles, the Circles icon", async () => {
    at(<CirclesHubPage />);
    expect(screen.getByTestId("circles-tab-private").getAttribute("aria-selected")).toBe("true");
    expect(screen.getByTestId("circles-tab-public")).toBeTruthy();
    expect(screen.queryByText("My Circles")).toBeNull();
    expect(screen.getByTestId("circles-tab-line").textContent).toBe("Private groups based on shared interests or communities.");
    expect(screen.getByTestId("create-private-circle").textContent).toBe("Create a Circle");
    expect(screen.getByTestId("circles-icon")).toBeTruthy();
    const priv = await screen.findByTestId("circle-card-5");
    expect(priv.textContent).toContain("Private");
    expect(priv.textContent).not.toContain("Administrator");
    expect(screen.queryByTestId("circle-card-3")).toBeNull();
  });
  it("Public tab: approved line, View Public Circles, the Public Circles I am in with the Administrator label", async () => {
    at(<CirclesHubPage />, "/?tab=public");
    expect(screen.getByTestId("circles-tab-line").textContent).toBe("Public groups based on shared interests or communities.");
    expect(screen.getByTestId("view-public-circles").getAttribute("href")).toBe("/account/circles/public");
    const pub = await screen.findByTestId("circle-card-3");
    expect(pub.textContent).toContain("Public");
    expect(pub.textContent).toContain("Administrator");
    expect(screen.queryByTestId("circle-card-5")).toBeNull();
  });
  it("flag off: no Public tab and no Public Circle listed; Private still links", async () => {
    state.flags = { publicCircles: false };
    at(<CirclesHubPage />, "/?tab=public");
    expect(screen.queryByTestId("circles-tab-public")).toBeNull();
    expect(screen.getByTestId("circles-tab-private").getAttribute("aria-selected")).toBe("true");
    expect((await screen.findByTestId("circle-card-5")).tagName).toBe("A");
    expect(screen.queryByTestId("circle-card-3")).toBeNull();
  });
  it("flag off: Public Circles page makes no discovery call", () => {
    state.flags = { publicCircles: false };
    at(<PublicCirclesPage />);
    expect(screen.getByTestId("public-circles-off")).toBeTruthy();
    expect(api.discoverPublicDiningCrews).not.toHaveBeenCalled();
  });
  it("Connects row is 'Circles', has the approved line and does not use the Connects icon", () => {
    const row = MY_CONNECTS_ROWS.find((r) => r.key === "circles");
    expect(row.title).toBe("Circles");
    expect(row.line).toBe("Social groups based on shared interests or communities");
    expect(row.icon).toBeNull();
  });
});

describe("Circles icon", () => {
  it("is two concentric incomplete circles: four arcs in the accent green, rounded ends, nothing inside", () => {
    const { container } = render(<CirclesIcon />);
    expect(container.querySelectorAll("path").length).toBe(4);
    expect(container.querySelectorAll("circle, text, line, rect").length).toBe(0);
    const svg = container.querySelector("svg");
    expect(svg.getAttribute("stroke-linecap")).toBe("round");
    expect(svg.getAttribute("stroke")).toBe("#0f7a24");
  });
});

describe("Public Circles", () => {
  it("View Public Circles: browses every cluster, has no search, joins, and has a Create Public Circle button", async () => {
    at(<PublicCirclesPage />);
    expect(await screen.findByTestId("public-circle-3")).toBeTruthy();
    expect(screen.getByTestId("create-public-circle").textContent).toBe("Create Public Circle");
    expect(screen.queryByTestId("circles-search")).toBeNull();
    expect(api.discoverPublicDiningCrews).toHaveBeenLastCalledWith(expect.not.objectContaining({ q: expect.anything() }));
    fireEvent.click(screen.getByText("Join"));
    await waitFor(() => expect(api.joinPublicCircle).toHaveBeenCalledWith(3));
  });
  it("create form has a required 'Circle description' and sends no cluster, and the type is explained", async () => {
    at(<PublicCirclesPage />);
    await screen.findByTestId("public-circle-3");
    fireEvent.click(screen.getByTestId("create-public-circle"));
    expect(screen.getByLabelText("Circle description").required).toBe(true);
    expect(screen.getByTestId("circle-type-explainer").textContent).toMatch(/can't be changed/);
    fireEvent.change(screen.getByTestId("circle-name"), { target: { value: "Late Night" } });
    fireEvent.change(screen.getByTestId("circle-description"), { target: { value: "After class food" } });
    fireEvent.submit(screen.getByTestId("create-circle-form"));
    await waitFor(() => expect(api.createDiningCrew).toHaveBeenCalledWith({ name: "Late Night", description: "After class food", visibility: "public" }));
  });
  it("Show more loads the next page and then goes away", async () => {
    api.discoverPublicDiningCrews
      .mockResolvedValueOnce({ crews: [{ id: 3, name: "First", member_count: 1 }], has_more: true, next_offset: 30 })
      .mockResolvedValueOnce({ crews: [{ id: 4, name: "Second", member_count: 2 }], has_more: false, next_offset: null });
    at(<PublicCirclesPage />);
    fireEvent.click(await screen.findByTestId("public-circles-more"));
    expect(await screen.findByTestId("public-circle-4")).toBeTruthy();
    expect(screen.getByTestId("public-circle-3")).toBeTruthy();
    expect(api.discoverPublicDiningCrews).toHaveBeenLastCalledWith({ limit: 30, offset: 30 });
    expect(screen.queryByTestId("public-circles-more")).toBeNull();
  });
});

describe("Circle page", () => {
  it("non-member sees information and the count but no member list, and can Join", async () => {
    state.crewDetail = { ...state.crewDetail, is_admin: false, viewer_role: null, members: [] };
    at(<PublicCirclePage />, "/account/circles/3");
    expect(await screen.findByTestId("circle-join")).toBeTruthy();
    expect(screen.getByTestId("circle-member-count").textContent).toContain("2 members");
    expect(screen.queryByTestId("circle-members")).toBeNull();
  });
  it("Administrator transfers only after explicit confirmation", async () => {
    at(<PublicCirclePage />, "/account/circles/3");
    fireEvent.click(await screen.findByTestId("circle-transfer-2"));
    expect(api.transferPublicCircleAdministration).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId("transfer-confirm"));
    await waitFor(() => expect(api.transferPublicCircleAdministration).toHaveBeenCalledWith(3, 2));
  });
  it("Edit form carries the 'Circle description' field; members get no admin controls", async () => {
    at(<PublicCirclePage />, "/account/circles/3");
    fireEvent.click(await screen.findByTestId("circle-edit"));
    expect(screen.getByLabelText("Circle description")).toBeTruthy();
  });
  it("a regular member sees no Administrator controls", async () => {
    state.crewDetail = { ...state.crewDetail, is_admin: false, viewer_role: "member" };
    at(<PublicCirclePage />, "/account/circles/3");
    await screen.findByTestId("circle-members");
    expect(screen.queryByTestId("circle-edit")).toBeNull();
    expect(screen.queryByTestId("circle-delete")).toBeNull();
    expect(screen.queryByTestId("circle-transfer-2")).toBeNull();
  });
  it("shows the Ask Menuply message when delete needs an operator", async () => {
    api.deleteDiningCrew.mockRejectedValueOnce(Object.assign(new Error("x"), { payload: { code: "operator_required" } }));
    vi.spyOn(window, "confirm").mockReturnValue(true);
    at(<PublicCirclePage />, "/account/circles/3");
    fireEvent.click(await screen.findByTestId("circle-delete"));
    expect((await screen.findByTestId("circle-error")).textContent).toContain("ask Menuply");
  });
  it("shows transfer_required and delete_instead messages when the Administrator tries to leave", () => {
    expect(circleErrorMessage({ payload: { code: "transfer_required" } })).toContain("Transfer administration");
    expect(circleErrorMessage({ payload: { code: "delete_instead" } })).toContain("Delete this Circle");
  });
});

describe("Profile line", () => {
  it("shows the server label, selectable to the Circle page; nothing when the flag is off", async () => {
    at(<PublicCircleProfileLines dinerId={2} />);
    const a = await screen.findByTestId("public-circle-line-3");
    expect(a.textContent).toBe("Member of USC Foodies Circle");
    expect(a.getAttribute("href")).toBe("/account/circles/3");
  });
  it("does not double the word Circle", () => {
    expect(memberOfLabel({ name: "Late Night Circle" })).toBe("Member of Late Night Circle");
    expect(memberOfLabel({ name: "Late Night" })).toBe("Member of Late Night Circle");
  });
  it("flag off: nothing is fetched or shown", () => {
    state.flags = { publicCircles: false };
    at(<PublicCircleProfileLines dinerId={2} />);
    expect(screen.queryByTestId("public-circle-profile-lines")).toBeNull();
    expect(api.listPublicCirclesForDiner).not.toHaveBeenCalled();
  });
});

describe("Updated Circles contract (Andre 2026-12-20)", () => {
  it("leave uses the public-circles route and shows the Administrator messages", async () => {
    state.crewDetail = { ...state.crewDetail, is_admin: false, viewer_role: "member" };
    at(<PublicCirclePage />, "/account/circles/3");
    fireEvent.click(await screen.findByTestId("circle-leave"));
    await waitFor(() => expect(api.leavePublicCircle).toHaveBeenCalledWith(3));
  });
  it("members see Circle events; only the Administrator gets event controls", async () => {
    state.crewDetail = { ...state.crewDetail, is_admin: false, viewer_role: "member" };
    const r = at(<PublicCirclePage />, "/account/circles/3");
    expect(await screen.findByTestId("circle-event-11")).toBeTruthy();
    expect(screen.queryByText("Cancel event")).toBeNull();
    r.unmount();
    state.crewDetail = { ...state.crewDetail, is_admin: true, viewer_role: "owner" };
    at(<PublicCirclePage />, "/account/circles/3");
    fireEvent.click(await screen.findByText("Cancel event"));
    await waitFor(() => expect(api.archivePublicCircleEvent).toHaveBeenCalledWith(3, 11));
  });
  it("uses the default Circles icon (accent green) as the Circle image, with no upload control", async () => {
    at(<PublicCirclePage />, "/account/circles/3");
    await screen.findByTestId("circle-members");
    expect(screen.getAllByTestId("circle-image").length).toBeGreaterThan(0);
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });
  it("labels the description 'Circle description' on the Circle page and cards", async () => {
    const r = at(<PublicCirclePage />, "/account/circles/3");
    await screen.findByTestId("circle-members");
    expect(document.body.textContent).toContain("Circle description:");
    r.unmount();
    state.crewsResp.crews[0].description = "About us";
    at(<CirclesHubPage />, "/?tab=public");
    expect((await screen.findByTestId("circle-card-3")).textContent).toContain("Circle description:");
  });
  it("a known minor gets a plain message and no workaround", () => {
    expect(circleErrorMessage({ payload: { code: "minor_not_eligible" } })).toBe("Public Circles are not available for your account.");
  });
  it("profile toggle reads the saved preference (null = ON, false = OFF), not memberships", async () => {
    api.getConsumerProfile.mockResolvedValueOnce({ profile: { show_public_circles: null } });
    const r = at(<PublicCirclesProfileToggle />);
    await waitFor(() => expect(screen.getByTestId("public-circles-profile-toggle").querySelector("input").disabled).toBe(false));
    expect(screen.getByTestId("public-circles-profile-toggle").querySelector("input").checked).toBe(true);
    r.unmount();
    api.getConsumerProfile.mockResolvedValueOnce({ profile: { show_public_circles: false } });
    at(<PublicCirclesProfileToggle />);
    await waitFor(() => expect(screen.getByTestId("public-circles-profile-toggle").querySelector("input").disabled).toBe(false));
    expect(screen.getByTestId("public-circles-profile-toggle").querySelector("input").checked).toBe(false);
    expect(api.listPublicCirclesForDiner).not.toHaveBeenCalled();
  });
  it("Administrator gets a Create Circle event link into the existing Events flow", async () => {
    at(<PublicCirclePage />, "/account/circles/3");
    expect((await screen.findByTestId("circle-create-event")).getAttribute("href")).toBe("/events?circle_id=3");
  });
});

describe("Social isolation: Connects are personal, Public Circles are community", () => {
  const FORBIDDEN = /available|who.s available|hungry|vibe|free now|calendar|invite to eat|invite everyone|add connect|\+ add|connect request/i;
  it("Circle page (member and admin), cards and browse show identity only", async () => {
    const r = at(<PublicCirclePage />, "/account/circles/3");
    await screen.findByTestId("circle-members");
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
    // Member names may open the diner's profile (where the existing, voluntary Connect flow lives) and nothing else.
    const links = [...screen.getByTestId("circle-members").querySelectorAll("a")].map((a) => a.getAttribute("href"));
    for (const h of links) expect(h).toMatch(/^\/account\/diners\/\d+$/);
    for (const b of screen.getByTestId("circle-members").querySelectorAll("button")) expect(b.textContent).toMatch(/^(Make Administrator|Remove)$/);
    r.unmount();
    const b = at(<PublicCirclesPage />);
    await screen.findByTestId("public-circle-3");
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
    b.unmount();
    at(<CirclesHubPage />, "/?tab=public");
    await screen.findByTestId("circle-card-3");
    expect(document.body.textContent).not.toMatch(FORBIDDEN);
  });
  it("Circles pages do not import plan-sharing, Hungry, Vibe or Connects-tile modules", () => {
    for (const f of ["CirclesPages.jsx", "PublicCirclePage.jsx"]) {
      const src = fs.readFileSync(`${process.cwd()}/src/pages/consumer/circles/${f}`, "utf8");
      expect(src).not.toMatch(/SocialPlan|Hungry|MyVibe|ConnectsNow|InvitePicker|whosAvailable|connectsHome|getConnectsHome/i);
    }
  });
});
