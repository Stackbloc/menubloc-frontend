// R-025: verification needs every source opened and every uncertain line ticked.
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MenubotVerification from "../MenubotVerification.jsx";
import * as api from "../../../lib/ownerApi.js";

vi.mock("../OwnerLayout.jsx", () => ({ OWNER_COLORS: { line: "#ccc", ink: "#000", muted: "#666", accent: "#06c" } }));
vi.mock("../../../lib/ownerApi.js", () => ({
  getKnowledgeBotVerification: vi.fn(),
  fetchKnowledgeBotSource: vi.fn(),
  verifyKnowledgeBotJob: vi.fn(),
  rejectKnowledgeBotJob: vi.fn(),
  reprocessKnowledgeBotSource: vi.fn(),
}));

const pack = (extra = {}) => ({
  fingerprint: "fp1",
  verified: false,
  quality: { verdict: "REVIEW", reasons: ["12% of offerings are unresolved"] },
  sources: [{ sha256: "a".repeat(64), file_name: "page-1.jpg", mime_type: "text/plain", viewed: false, evidence_id: "e1" }],
  unresolved: [{ id: "d1", name: "Mystery Plate", price: null, reason: "price_unreadable" }],
  rejected: [{ name: "Order now", price: null, reasons: ["site_text"] }],
  set_aside: [],
  lines: [{ name: "Pad Thai", price: 14, section: "Entrees" }],
  ...extra,
});

const props = () => ({ jobId: "j1", revision: "1", canEdit: true, onStatus: vi.fn(), onEdit: vi.fn(), onAddSources: vi.fn(), onReadAgain: vi.fn(), onRejected: vi.fn() });
const verifyButton = () => screen.getByRole("button", { name: /verify/i });

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.URL.createObjectURL = () => "blob:x";
  globalThis.URL.revokeObjectURL = () => {};
  api.getKnowledgeBotVerification.mockResolvedValue(pack());
  api.fetchKnowledgeBotSource.mockResolvedValue({ type: "text/plain", text: async () => "Pad Thai $14.00" });
  api.verifyKnowledgeBotJob.mockResolvedValue({ ok: true });
});
afterEach(cleanup);

describe("MenubotVerification", () => {
  it("cannot verify until the source is opened and the uncertain line ticked", async () => {
    const p = props();
    render(<MenubotVerification {...p} />);
    await screen.findByText("Pad Thai");
    expect(verifyButton().disabled).toBe(true);
    URL.createObjectURL = () => "blob:x";
    fireEvent.click(screen.getByRole("button", { name: /page-1\.jpg/ }));
    await screen.findByText("Pad Thai $14.00");
    expect(verifyButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /Mystery Plate/ }));
    expect(verifyButton().disabled).toBe(false);
    fireEvent.click(verifyButton());
    await waitFor(() => expect(api.verifyKnowledgeBotJob).toHaveBeenCalledWith("j1", { fingerprint: "fp1", acknowledged: ["d1"] }));
  });

  it("a failed extraction cannot be verified", async () => {
    api.getKnowledgeBotVerification.mockResolvedValue(pack({ quality: { verdict: "FAIL", reasons: [] }, sources: [{ sha256: "b".repeat(64), viewed: true }], unresolved: [] }));
    render(<MenubotVerification {...props()} />);
    await screen.findByText(/cannot be published/);
    expect(verifyButton().disabled).toBe(true);
  });

  it("while correcting lines, shows the sources only, with no verify or reject", async () => {
    render(<MenubotVerification jobId="j1" canEdit={false} sourceOnly />);
    fireEvent.click(await screen.findByRole("button", { name: /page-1\.jpg/ }));
    await screen.findByText("Pad Thai $14.00");
    expect(screen.queryByRole("button", { name: /verify|Correct lines|Reject/i })).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
  });

  it("opening the editor does not verify", async () => {
    const p = props();
    render(<MenubotVerification {...p} />);
    await screen.findByText("Pad Thai");
    fireEvent.click(screen.getByRole("button", { name: "Correct lines" }));
    expect(p.onEdit).toHaveBeenCalled();
    expect(api.verifyKnowledgeBotJob).not.toHaveBeenCalled();
    expect(p.onStatus).toHaveBeenLastCalledWith({ required: true, verified: false });
  });

  it("an older server without the step leaves publishing as it was", async () => {
    api.getKnowledgeBotVerification.mockRejectedValue(Object.assign(new Error("Request failed (404)"), { status: 404, payload: {} }));
    const p = props();
    const { container } = render(<MenubotVerification {...p} />);
    await waitFor(() => expect(p.onStatus).toHaveBeenCalledWith({ required: false, verified: false }));
    expect(container.textContent).toBe("");
  });
});

// 2026-12-30 (Andre): "the source should be a link to the actual source (clickable)".
describe("web page source", () => {
  it("is a link to the page itself, and clicking it counts as opening the source", async () => {
    const url = "https://example.com/menu/";
    api.getKnowledgeBotVerification.mockResolvedValue(pack({ sources: [{ sha256: "c".repeat(64), url, mime_type: "text/plain", viewed: false }], unresolved: [] }));
    render(<MenubotVerification {...props()} />);
    const link = await screen.findByRole("link", { name: url });
    expect(link.getAttribute("href")).toBe(url);
    expect(link.getAttribute("target")).toBe("_blank");
    expect(verifyButton().disabled).toBe(true);
    fireEvent.click(link);
    await screen.findByText("Pad Thai $14.00");
    expect(verifyButton().disabled).toBe(false);
  });
});

// 2026-12-28 (Andre): "why is it so difficult to send the menu to CK?" — the same steps, beside Send.
describe("verify beside Send", () => {
  it("has no verify button there: Send records the check once every source is opened and line ticked", async () => {
    const slot = document.body.appendChild(document.createElement("div"));
    const onReady = vi.fn();
    render(<MenubotVerification {...props()} shortcutSlot={slot} onReady={onReady} />);
    await screen.findByText("Pad Thai");
    const beside = within(slot);
    expect(screen.queryByRole("button", { name: /verify/i })).toBeNull();
    const opened = vi.spyOn(window, "open").mockImplementation(() => null);
    fireEvent.click(beside.getByRole("button", { name: "Open page-1.jpg" }));
    await screen.findByText("Pad Thai $14.00");
    expect(onReady).not.toHaveBeenCalled(); // the uncertain line is still not ticked
    expect(slot.textContent).toContain("Tick this line to show you checked it");
    fireEvent.click(beside.getByRole("checkbox", { name: /Mystery Plate/ })); // ticked here, no scrolling
    api.getKnowledgeBotVerification.mockResolvedValue(pack({ verified: true }));
    await waitFor(() => expect(onReady).toHaveBeenLastCalledWith({ confirm: expect.any(Function) }));
    expect(api.verifyKnowledgeBotJob).not.toHaveBeenCalled(); // nothing is recorded until Send
    await onReady.mock.calls.at(-1)[0].confirm();
    await waitFor(() => expect(api.verifyKnowledgeBotJob).toHaveBeenCalledWith("j1", { fingerprint: "fp1", acknowledged: ["d1"] }));
    await waitFor(() => expect(slot.textContent).toBe("")); // verified: nothing left to do beside Send
    slot.remove();
    opened.mockRestore();
  });
});
