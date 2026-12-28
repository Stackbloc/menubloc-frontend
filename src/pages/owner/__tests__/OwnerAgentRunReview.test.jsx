// @vitest-environment jsdom
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const review = (extra) => ({ restaurant_id: null, on_menuply: true, menubot_job_id: null, missing_menu: false, missing_hours: false, address_gaps: [], missing_address: false, lines_read: 0, lines_to_check: 0, examples: [], complete: false, ...extra });

vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <div>{children}</div>,
  OWNER_COLORS: { ink: "#000", line: "#ddd", accent: "#0a0", muted: "#666" },
  PageCard: ({ children }) => <div>{children}</div>,
  SectionTitle: ({ title }) => <h2>{title}</h2>,
}));
vi.mock("../../../lib/ownerApi.js", () => {
  const places = [
    { id: 1, name: "Far Bar", status: "review", menubot_job_id: "j1", matched_restaurant_id: 2142 },
    { id: 2, name: "Sushi Gala", status: "approved", menubot_job_id: "j2", matched_restaurant_id: 2202 },
  ];
  const stub = () => Promise.resolve({});
  return {
    createAgentPlaceProfile: stub, objectiveAgentAction: stub, prepareAgentPlace: stub, proposeAgentCluster: stub, publishAgentPlace: stub,
    publishAllAgentRun: stub, recheckAgentPlace: stub, rejectAgentPlace: stub, runAgentAgain: stub, startAgentObjective: stub, takeDownAgentPlace: stub, takeDownAgentPlaces: stub,
    getOwnerRestaurantCuisines: () => Promise.resolve({ cuisines: [] }),
    listAgentClusters: () => Promise.resolve({ clusters: [] }),
    listAgentPublished: () => Promise.resolve({ places: [] }),
    listAgentObjectives: () => Promise.resolve({ objectives: [] }),
    getAgentObjective: () => Promise.resolve({ objective: { id: 7, name: "Little Tokyo", status: "completed", params: { cluster_id: 3 } }, places }),
    getAgentRunReview: () => Promise.resolve({
      places: {
        1: review({ restaurant_id: 2142, menubot_job_id: "j1", missing_menu: true, lines_read: 107, lines_to_check: 1, examples: [{ name: "Shinjuku Cactus Dreams", price: 316, issues: ["Unusual price, verify it before publishing"] }] }),
        2: review({ restaurant_id: 2202, menubot_job_id: "j2", complete: true }),
      },
    }),
  };
});
vi.mock("../OwnerFranchiseBot.jsx", () => ({
  Pill: ({ children }) => <span>{children}</span>,
  Step: ({ children }) => <div>{children}</div>,
  errorStyle: {}, inputStyle: {}, labelStyle: {}, mutedStyle: {}, primaryButtonStyle: () => ({}), secondaryButtonStyle: {}, tdStyle: {}, thStyle: {},
}));

import OwnerAgent from "../OwnerAgent.jsx";

window.HTMLElement.prototype.scrollIntoView = () => {};

afterEach(cleanup);

describe("ScoutBot run review", () => {
  it("opens the run in the address, shows what is missing and filters by it", async () => {
    render(<MemoryRouter initialEntries={["/owner/bots/agent?run=7"]}><OwnerAgent /></MemoryRouter>);
    expect(await screen.findByText("1 of 107 menu lines held back")).toBeTruthy();
    expect(screen.getByText(/Unusual price, verify it/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Open the cluster dashboard" }).getAttribute("href")).toBe("/owner/clusters/3");
    fireEvent.click(screen.getByRole("button", { name: /Menu lines held back/ }));
    expect(screen.getByText("Far Bar")).toBeTruthy();
    expect(screen.queryByText("Sushi Gala")).toBeNull();
  });
});
