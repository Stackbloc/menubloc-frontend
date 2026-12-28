// 2026-12-28 (Andre): "this step is confusing to me! simplify this so it is clear how to send this work to CK!"
// One Send button: open the source, press Send. Send records the check, then applies.
// @vitest-environment jsdom
import React from "react";
import { MemoryRouter } from "react-router-dom";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const calls = [];
let quality = { verdict: "PASS", reasons: [] };
const pack = {
  verified: false, fingerprint: "fp1", quality: { verdict: "PASS", reasons: [] },
  sources: [{ sha256: "a", url: "https://order.example.com/menu/", viewed: false }],
  lines: [{ name: "Pork Buns", price: 6.5 }], unresolved: [], rejected: [], set_aside: [],
};
vi.mock("../../../lib/ownerApi.js", () => ({
  getKnowledgeBotJob: vi.fn(async () => ({
    job: { id: "j1", status: "awaiting_confirmation", restaurant_id: null, target_name: "Ramen", target_type: "restaurant",
      research_report: { quality: { verdict: "PASS" }, menu_candidates: [{ name: "Pork Buns", price: 6.5 }] }, preview_plan: { conflicts: [] } },
    evidence: [],
  })),
  getKnowledgeBotVerification: vi.fn(async () => ({ ...pack, quality, verified: calls.includes("verify") })),
  fetchKnowledgeBotSource: vi.fn(async () => new Blob(["Pork Buns 6.50"], { type: "text/plain" })),
  verifyKnowledgeBotJob: vi.fn(async () => calls.push("verify")),
  applyKnowledgeBotJob: vi.fn(async () => calls.push("apply")),
  listKnowledgeBotClusters: vi.fn(async () => ({ clusters: [] })),
  createKnowledgeBotJob: vi.fn(), findKnowledgeBotMenu: vi.fn(), lookupKnowledgeBotRestaurant: vi.fn(),
  saveKnowledgeBotMenuItems: vi.fn(), updateKnowledgeBotJob: vi.fn(), uploadKnowledgeBotEvidence: vi.fn(),
  rejectKnowledgeBotJob: vi.fn(), reprocessKnowledgeBotSource: vi.fn(),
}));
vi.mock("../OwnerLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div>, OWNER_COLORS: {}, PageCard: ({ children }) => <div>{children}</div> }));
vi.mock("../OwnerBrandStorePicker.jsx", () => ({ default: () => null }));
vi.mock("../MenusTabs.jsx", () => ({ default: () => null }));
vi.mock("../MenuRestorePanel.jsx", () => ({ default: () => null }));
vi.mock("../OwnerRestaurantContextHeader.jsx", () => ({ useActiveRestaurant: () => null }));
vi.mock("../../../context/OwnerContext.jsx", () => ({ useOwner: () => ({ operator: null }) }));

import OwnerKnowledgeBot from "../OwnerKnowledgeBot.jsx";

afterEach(cleanup);

describe("Menubot send step", () => {
  it("asks for the source, then one Send button records the check and sends", async () => {
    URL.createObjectURL = () => "blob:x";
    URL.revokeObjectURL = () => {};
    const tab = vi.spyOn(window, "open").mockImplementation(() => null);
    render(<MemoryRouter initialEntries={["/owner/menubot?job=j1"]}><OwnerKnowledgeBot /></MemoryRouter>);
    const open = await screen.findByRole("button", { name: "Open https://order.example.com/menu/" });
    const send = () => screen.getByRole("button", { name: "Send 1 items to CK" });
    expect(send().disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /verify/i })).toBeNull();
    fireEvent.click(open);
    expect(tab).toHaveBeenCalledWith("https://order.example.com/menu/", "_blank", "noopener,noreferrer");
    await waitFor(() => expect(send().disabled).toBe(false));
    expect(calls).toEqual([]);
    fireEvent.click(send());
    await waitFor(() => expect(calls).toEqual(["verify", "apply"]));
    tab.mockRestore();
  });

  it("a read that failed says why and what to do, with no greyed-out Send", async () => {
    quality = { verdict: "FAIL", reasons: ["83% of offerings are unresolved"] };
    render(<MemoryRouter initialEntries={["/owner/menubot?job=j1"]}><OwnerKnowledgeBot /></MemoryRouter>);
    const box = await screen.findByTestId("menubot-cannot-send");
    expect(box.textContent).toContain("can’t be sent to CK");
    expect(box.textContent).toContain("83% of offerings are unresolved");
    expect(screen.queryByRole("button", { name: "Send 1 items to CK" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add a clearer menu" }));
    await waitFor(() => expect(screen.queryByTestId("menubot-cannot-send")).toBeNull());
    expect(screen.getByRole("button", { name: /Find menu/ })).toBeTruthy();
  });
});
