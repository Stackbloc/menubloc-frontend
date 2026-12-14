/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("../FeedCommentsSheet.jsx", () => ({
  default: ({ postId, focusCommentId, onClose }) => (
    <div data-testid="sheet" data-post={postId} data-focus={focusCommentId ?? ""}>
      <button type="button" onClick={onClose}>close sheet</button>
    </div>
  ),
}));
vi.mock("../FeedVideoActionRail.jsx", () => ({
  default: ({ commentCount, onComments }) =>
    onComments ? (
      <button type="button" data-testid="rail-comment" onClick={onComments}>{commentCount}</button>
    ) : null,
}));
vi.mock("../../../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: false }) }));
vi.mock("../ReportDealButton.jsx", () => ({ default: () => null }));
vi.mock("../DealReportBox.jsx", () => ({ default: () => null }));

import DealVideoSwipe from "../DealVideoSwipe.jsx";
import { dealCommentLink, mapDealsToFeedVideoItems } from "../../../../lib/feedDealVideos.js";

const deal = (extra = {}) => ({ deal_id: 12, title: "Taco night", video_url: "https://v/d.mp4", restaurant_name: "Casa", ...extra });
const report = (extra = {}) => ({ deal_report_id: 5, clip_id: 77, informational: true, video_url: "https://v/r.mp4", ...extra });
const reel = (items, props = {}) =>
  render(
    <MemoryRouter>
      <DealVideoSwipe items={items} {...props} />
    </MemoryRouter>
  );

beforeEach(() => {
  window.HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve());
  window.HTMLMediaElement.prototype.pause = vi.fn();
  window.HTMLMediaElement.prototype.load = vi.fn();
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(cleanup);

describe("comments on deal clips", () => {
  it("opens the deal's own thread", () => {
    reel(mapDealsToFeedVideoItems([deal({ comment_count: 3 })]));
    expect(screen.queryByTestId("sheet")).toBeNull();
    fireEvent.click(screen.getByTestId("rail-comment"));
    expect(screen.getByTestId("sheet").dataset.post).toBe("deal:12");
    fireEvent.click(screen.getByText("close sheet"));
    expect(screen.queryByTestId("sheet")).toBeNull();
  });

  it("a diner's deal report uses its own clip's thread", () => {
    reel(mapDealsToFeedVideoItems([], [report({ comment_count: 0 })]));
    fireEvent.click(screen.getByTestId("rail-comment"));
    expect(screen.getByTestId("sheet").dataset.post).toBe("ate:77");
  });

  it("shows no Comment button when the server sends no count", () => {
    reel(mapDealsToFeedVideoItems([deal()], [report()]));
    expect(screen.queryByTestId("rail-comment")).toBeNull();
  });

  it("a notification link opens its comment, even when the deal is not in this city's reel", () => {
    const linked = dealCommentLink(new URLSearchParams("deal=99&comment=34"));
    const closed = vi.fn();
    reel([], { linkedComments: linked, onLinkedCommentsClosed: closed });
    expect(screen.getByTestId("sheet").dataset.post).toBe("deal:99");
    expect(screen.getByTestId("sheet").dataset.focus).toBe("34");
    fireEvent.click(screen.getByText("close sheet"));
    expect(closed).toHaveBeenCalled();
    expect(dealCommentLink(new URLSearchParams("report=5&clip=ate%3A77&comment=2"))).toEqual({ post: "ate:77", commentId: 2 });
    expect(dealCommentLink(new URLSearchParams("deal=12"))).toBeNull();
  });
});
