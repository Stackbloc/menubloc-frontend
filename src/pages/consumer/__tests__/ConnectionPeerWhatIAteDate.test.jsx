/* @vitest-environment jsdom */

/** A Connects post opens the diary on its own day (?date=); anything else opens on today. */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true, loading: false }) }));
vi.mock("../../../lib/consumerApi.js", () => ({ listConnections: async () => ({ accepted: [{ peer: { id: 4 } }] }) }));
vi.mock("../../../components/StickyPageHeader.jsx", () => ({ default: () => null }));
vi.mock("../../../components/BottomNav.jsx", () => ({ default: () => null }));
vi.mock("../../../components/consumer/WhatIAteTodaySection.jsx", () => ({
  default: ({ initialDate }) => <span data-testid="diary-date">{initialDate || "today"}</span>,
}));

import ConnectionPeerWhatIAtePage from "../ConnectionPeerWhatIAtePage.jsx";

const open = (query) =>
  render(
    <MemoryRouter initialEntries={[`/account/connections/4/what-i-ate${query}`]}>
      <Routes>
        <Route path="/account/connections/:peerId/what-i-ate" element={<ConnectionPeerWhatIAtePage />} />
      </Routes>
    </MemoryRouter>
  );

describe("Connect diary date", () => {
  it.each([
    ["?date=2026-12-10", "2026-12-10"],
    ["", "today"],
    ["?date=yesterday", "today"],
  ])("%s opens %s", async (query, shown) => {
    open(query);
    expect((await screen.findByTestId("diary-date")).textContent).toBe(shown);
  });
});
