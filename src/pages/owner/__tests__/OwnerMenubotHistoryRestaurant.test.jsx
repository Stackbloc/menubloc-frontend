// 2026-12-28 (Andre): a restaurant's history link shows that restaurant, not every Menubot job.
// @vitest-environment jsdom
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ownerScreen } from "../../../lib/ownerScopeRegistry.js";

vi.mock("../../../lib/ownerApi.js", () => ({
  listKnowledgeBotJobs: vi.fn(async () => ({ jobs: [{ id: "j1", created_at: "2026-12-28T00:00:00Z", target_name: "Oomasa", status: "awaiting_approval" }] })),
  getKnowledgeBotJob: vi.fn(),
  retryKnowledgeBotFailed: vi.fn(),
}));
vi.mock("../OwnerLayout.jsx", () => ({
  default: ({ children }) => <div>{children}</div>, OWNER_COLORS: {}, PageCard: ({ children }) => <div>{children}</div>,
  EmptyState: ({ children }) => <div>{children}</div>, SectionTitle: ({ title, action }) => <div><h2>{title}</h2>{action}</div>,
}));

import OwnerKnowledgeBotHistory from "../OwnerKnowledgeBotHistory.jsx";
import { listKnowledgeBotJobs } from "../../../lib/ownerApi.js";

afterEach(cleanup);

describe("Menubot history for one restaurant", () => {
  it("asks only for that restaurant and says whose history it is", async () => {
    render(<MemoryRouter initialEntries={["/owner/menubot/history?restaurant=2197"]}><OwnerKnowledgeBotHistory /></MemoryRouter>);
    expect(await screen.findByText("Menu history for Oomasa")).toBeTruthy();
    expect(listKnowledgeBotJobs).toHaveBeenCalledWith({ limit: 100, restaurant_id: 2197 });
    expect(screen.getByRole("link", { name: "Show all restaurants" })).toBeTruthy();
    expect(ownerScreen("/owner/menubot/history", "?restaurant=2197")).toMatchObject({ scope: "restaurant", restaurantId: 2197 });
    expect(ownerScreen("/owner/menubot/history", "").scope).toBe("filter");
  });
});
