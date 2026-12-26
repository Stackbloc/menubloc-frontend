/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({ listFeedComments: vi.fn(), listFeedCommentReplies: vi.fn(), createFeedComment: vi.fn(), updateFeedComment: vi.fn(), deleteFeedComment: vi.fn() }));
vi.mock("../../../../lib/consumerApi.js", () => api);
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true }) }));
vi.mock("../../../../lib/engagementTracking.js", () => ({ trackCommentsOpen: vi.fn() }));
vi.mock("../../../safety/ClipSafetyMenu.jsx", () => ({ default: ({ onHidden }) => <button type="button" onClick={onHidden}>hide-it</button> }));

import FeedCommentsSheet from "../FeedCommentsSheet.jsx";

afterEach(cleanup);

describe("reporting a clip comment", () => {
  it("takes it out of the header count and the clip's count", async () => {
    api.listFeedComments.mockResolvedValue({
      comments: [{ id: 2, post: "ate:1", parent_id: null, deleted: false, body: "hi", mine: false, created_at: new Date().toISOString(), author: { id: 3, name: "D" }, reply_count: 0 }],
      total: 1,
      can_comment: true,
    });
    const onCount = vi.fn();
    render(<MemoryRouter><FeedCommentsSheet open postId="ate:1" onClose={vi.fn()} onCountChange={onCount} /></MemoryRouter>);
    await screen.findByText("1 comment");
    fireEvent.click(screen.getByRole("button", { name: "hide-it" }));
    expect(screen.getByText("0 comments")).toBeTruthy();
    expect(onCount).toHaveBeenLastCalledWith(0);
  });
});
