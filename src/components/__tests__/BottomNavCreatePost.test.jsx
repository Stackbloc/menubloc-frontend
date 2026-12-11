/* @vitest-environment jsdom */
/** The bottom-bar X opens Create a Post (as the app); the older action list is one tap further. */
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const mockNavigate = vi.fn();
vi.mock("react-router-dom", () => ({
  Link: ({ children }) => <a>{children}</a>,
  useLocation: () => ({ pathname: "/" }),
  useNavigate: () => mockNavigate,
}));
vi.mock("../../context/OrderCartContext.jsx", () => ({ useOrderCart: () => ({ itemCount: 0 }) }));
vi.mock("../../context/LanguageContext.jsx", () => ({ useLanguage: () => ({ t: (_k, d) => d }) }));
vi.mock("../../context/ConsumerContext.jsx", () => ({ useConsumer: () => ({ isAuthenticated: true }) }));
vi.mock("../../lib/useUnreadNotifications.js", () => ({ useUnreadNotifications: () => 0 }));
vi.mock("../../hooks/useConsumerFeatureFlags.js", () => ({ default: () => ({ unifiedPost: true }) }));
vi.mock("../MenuplyActionSheet.jsx", () => ({ default: ({ open }) => (open ? <div data-testid="old-actions" /> : null) }));

import BottomNav from "../BottomNav.jsx";

globalThis.ResizeObserver = class { observe() {} disconnect() {} };
afterEach(cleanup);

describe("bottom-bar X", () => {
  it("opens Create a Post and hands the choice to the Feed", () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    expect(screen.queryByTestId("old-actions")).toBeNull();
    fireEvent.click(screen.getByTestId("create-post-eating"));
    expect(mockNavigate).toHaveBeenCalledWith("/feed", { state: { createPost: "eating" } });
  });

  it("keeps the other actions behind Plans, invites & more", () => {
    render(<BottomNav />);
    fireEvent.click(screen.getByRole("button", { name: "Post" }));
    fireEvent.click(screen.getByTestId("create-post-more"));
    expect(screen.getByTestId("old-actions")).toBeTruthy();
  });
});
