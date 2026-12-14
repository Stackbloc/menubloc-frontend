/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const api = vi.hoisted(() => ({
  listFeedComments: vi.fn(),
  listFeedCommentReplies: vi.fn(),
  createFeedComment: vi.fn(),
  updateFeedComment: vi.fn(),
  deleteFeedComment: vi.fn(),
}));
vi.mock("../../../../lib/consumerApi.js", () => api);
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true }) }));
vi.mock("../../../../lib/engagementTracking.js", () => ({ trackCommentsOpen: vi.fn() }));
vi.mock("../../../safety/ClipSafetyMenu.jsx", () => ({ default: () => null }));

import FeedCommentsSheet from "../FeedCommentsSheet.jsx";

const row = (id, mine, body) => ({
  id, post: "ate:1", parent_id: null, deleted: false, body, edited: false, mine,
  created_at: new Date().toISOString(), author: { id, name: `Diner ${id}` }, reply_to: null, reply_count: 0,
});

async function open(onClose = vi.fn()) {
  render(
    <MemoryRouter>
      <FeedCommentsSheet open postId="ate:1" onClose={onClose} />
    </MemoryRouter>
  );
  await screen.findByText("frist");
  return onClose;
}

beforeEach(() => {
  vi.clearAllMocks();
  api.listFeedComments.mockResolvedValue({ comments: [row(1, true, "frist"), row(2, false, "hi")], total: 2, can_comment: true });
});
afterEach(cleanup);

describe("editing a clip comment", () => {
  it("offers Edit on your own comment only and saves the new words", async () => {
    api.updateFeedComment.mockResolvedValue({ comment: { ...row(1, true, "first"), edited: true } });
    await open();
    expect(screen.getAllByTestId("feed-comment-edit")).toHaveLength(1);
    fireEvent.click(screen.getByTestId("feed-comment-edit"));
    const box = screen.getByTestId("feed-comment-edit-input");
    expect(box.value).toBe("frist");
    fireEvent.change(box, { target: { value: "first" } });
    fireEvent.click(screen.getByTestId("feed-comment-save"));
    await screen.findByText("first");
    expect(api.updateFeedComment).toHaveBeenCalledWith(1, { body: "first" });
    expect(screen.getByTestId("feed-comment-edited")).toBeTruthy();
    expect(screen.queryByTestId("feed-comment-edit-input")).toBeNull();
  });

  it("keeps what you typed and says why when saving is refused", async () => {
    api.updateFeedComment.mockRejectedValue(new Error("That can't be posted. Change the wording and try again."));
    await open();
    fireEvent.click(screen.getByTestId("feed-comment-edit"));
    fireEvent.change(screen.getByTestId("feed-comment-edit-input"), { target: { value: "nope" } });
    fireEvent.click(screen.getByTestId("feed-comment-save"));
    await screen.findByRole("alert");
    expect(screen.getByTestId("feed-comment-edit-input").value).toBe("nope");
  });

  it("Escape cancels the edit without closing the comments", async () => {
    const onClose = await open();
    fireEvent.click(screen.getByTestId("feed-comment-edit"));
    fireEvent.keyDown(screen.getByTestId("feed-comment-edit-input"), { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("feed-comment-edit-input")).toBeNull());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByText("frist")).toBeTruthy();
  });
});
