// Restaurant Manager → Deals is one restaurant's deals; Platform → Deals is every restaurant's figures.
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";

let active = null;
vi.mock("../OwnerRestaurantContextHeader.jsx", () => ({ useActiveRestaurant: () => active }));
vi.mock("../OwnerLayout.jsx", () => ({ default: ({ children }) => <div>{children}</div>, OWNER_COLORS: {} }));
vi.mock("../OwnerDealsOverview.jsx", () => ({ default: () => <div>overview of every restaurant</div> }));

import OwnerDeals from "../OwnerDeals.jsx";

let where = "";
function Where() {
  const location = useLocation();
  where = `${location.pathname}${location.search}`;
  return null;
}
// Mounted only on the page it was opened at, as a route would be.
function Once({ children }) {
  const { pathname } = useLocation();
  const [first] = React.useState(pathname);
  return pathname === first ? children : null;
}
const at = (path, platform = false) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      {path.startsWith("/owner/deals") || platform ? <Once><OwnerDeals platform={platform} /></Once> : null}
      <Where />
    </MemoryRouter>
  );

afterEach(() => {
  cleanup();
  active = null;
});

describe("Owner Deals", () => {
  it("opens the picked restaurant's deals", () => {
    active = { id: 2202 };
    at("/owner/deals");
    expect(where).toBe("/owner/restaurant-manager?restaurant=2202&section=deals");
  });

  it("opens the restaurant search when none is picked", () => {
    at("/owner/deals");
    expect(where).toBe("/owner/restaurant-manager?section=deals");
  });

  it("sends a status link to the system-wide page", () => {
    active = { id: 2202 };
    at("/owner/deals?status=live");
    expect(where).toBe("/owner/platform-deals?status=live");
  });

  it("shows every restaurant's figures under Platform, whatever is picked", () => {
    active = { id: 2202 };
    at("/owner/platform-deals", true);
    expect(screen.getByText("overview of every restaurant")).toBeTruthy();
    expect(where).toBe("/owner/platform-deals");
  });
});
