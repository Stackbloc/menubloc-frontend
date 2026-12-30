/* @vitest-environment jsdom */

// 2026-12-07 (Vistango): the Menubot "where should these dishes go?" choices and the "Restore a previous menu" list.

import React, { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const api = vi.hoisted(() => ({
  getMenuPlacement: vi.fn(),
  getMenuAdditions: vi.fn(),
  listMenuRestorePoints: vi.fn(),
  previewMenuRestore: vi.fn(),
  restoreMenuPoint: vi.fn(),
  saveMenuRestorePoint: vi.fn(),
}));
vi.mock("../../../lib/ownerApi.js", () => api);
vi.mock("../OwnerLayout.jsx", () => ({ OWNER_COLORS: { accent: "#a33", line: "#ddd", muted: "#777" } }));

import MenuAddChoices from "../MenuAddChoices.jsx";
import MenuRestorePanel from "../MenuRestorePanel.jsx";

const PLACEMENT = {
  has_menu: true,
  default_mode: "add",
  tabs_shown_to_diners: false,
  target_menu: { id: 14218, name: "Vistango menu", visible_items: 79, tabs: [] },
  note: null,
};

function Harness({ onState }) {
  const [value, setValue] = useState({ add_mode: "", tab_name: "", existing_tab_name: "", replace_confirmed: false });
  onState?.(value);
  return <MenuAddChoices restaurantId={78566} dishCount={23} value={value} onChange={(p) => setValue((v) => ({ ...v, ...p }))} />;
}

describe("MenuAddChoices", () => {
  beforeEach(() => {
    api.getMenuPlacement.mockResolvedValue(PLACEMENT);
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("defaults to adding to the current menu and says the existing dishes stay", async () => {
    let last;
    render(<Harness onState={(v) => { last = v; }} />);
    await screen.findByText(/Add to “Vistango menu”/);
    await waitFor(() => expect(last.add_mode).toBe("add"));
    expect(screen.getByText(/79 menu items now showing stay exactly as they are/)).toBeTruthy();
    expect(screen.queryByText(/Separate menus by section/)).toBeNull();
  });

  it("new tab asks for a name; replace asks for a confirmation", async () => {
    let last;
    render(<Harness onState={(v) => { last = v; }} />);
    await screen.findByText(/Add as a new tab/);
    fireEvent.click(screen.getByLabelText(/Add as a new tab/));
    const name = await screen.findByPlaceholderText("Breakfast");
    fireEvent.change(name, { target: { value: "Breakfast" } });
    expect(last.add_mode).toBe("tab");
    expect(last.tab_name).toBe("Breakfast");

    fireEvent.click(screen.getByLabelText(/Replace the menu/));
    expect(last.add_mode).toBe("replace");
    expect(last.replace_confirmed).toBe(false);
    fireEvent.click(screen.getByLabelText(/Yes, hide the 79 menu items/));
    expect(last.replace_confirmed).toBe(true);
    // going back to add clears the confirmation
    fireEvent.click(screen.getByLabelText(/Add to “Vistango menu”/));
    expect(last.replace_confirmed).toBe(false);
  });

  it("says how many are already live, lists the new ones and asks only about those", async () => {
    api.getMenuAdditions.mockResolvedValue({ read: 66, already_on_menu: 63, price_differences: [], new_items: [{ name: "Amino Jersey", price: 60 }, { name: "Espresso Candle", price: 15 }, { name: "Matcha Candle", price: 15 }] });
    render(<MenuAddChoices restaurantId={79613} jobId="j1" dishCount={66} value={{}} onChange={() => {}} />);
    expect(await screen.findByText("63 of the 66 dishes read are already live. 3 are new:")).toBeTruthy();
    expect(screen.getByText("Where should the 3 new items go?")).toBeTruthy();
    expect(screen.getByText("Matcha Candle")).toBeTruthy();
    expect(screen.getByText(/The 3 new items join this menu/)).toBeTruthy();
  });

  it("offers nothing to add when every dish is already live", async () => {
    api.getMenuAdditions.mockResolvedValue({ read: 63, already_on_menu: 63, price_differences: [], new_items: [] });
    render(<MenuAddChoices restaurantId={79613} jobId="j1" dishCount={63} value={{}} onChange={() => {}} />);
    expect(await screen.findByText("There is nothing to add.")).toBeTruthy();
    expect(screen.queryByText(/Add as a new tab/)).toBeNull();
  });

  it("shows nothing for a restaurant with no menu yet", async () => {
    api.getMenuPlacement.mockResolvedValue({ ...PLACEMENT, has_menu: false, target_menu: null });
    const { container } = render(<Harness />);
    await waitFor(() => expect(api.getMenuPlacement).toHaveBeenCalled());
    expect(container.textContent).toBe("");
  });
});

describe("MenuRestorePanel", () => {
  const POINT = { id: 7, label: "Before Menubot add (job 94deb008)", source: "menubot_add", created_at: "2026-12-06T17:07:00Z", visible_item_count: 79, menu_count: 4, restored_at: null };
  beforeEach(() => {
    api.listMenuRestorePoints.mockResolvedValue({ restore_points: [POINT] });
    api.previewMenuRestore.mockResolvedValue({
      nothing_to_do: false, will_show: 0, will_hide: 23, menus_archived: 1, menus_put_back: 0,
      examples: { hide: [{ id: 1, name: "Avocado Toast" }], show: [] }, note: "Nothing is deleted.",
    });
    api.restoreMenuPoint.mockResolvedValue({ restored_point_id: 7, shown_again: 0, hidden_added_since: 23, menus_archived: 1 });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("previews first, restores only on the second click, and says nothing was deleted", async () => {
    const { container } = render(<MenuRestorePanel restaurantId={78566} />);
    container.querySelector("details").open = true;
    await screen.findByText("Before Menubot add (job 94deb008)");
    expect(api.restoreMenuPoint).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("See what restoring does"));
    await screen.findByText(/Restoring will show/);
    expect(screen.getByText(/Avocado Toast/)).toBeTruthy();
    expect(api.restoreMenuPoint).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText("Restore this menu"));
    await waitFor(() => expect(api.restoreMenuPoint).toHaveBeenCalledWith(78566, 7));
    await screen.findByText(/Today's menu was saved first/);
  });

  it("shows nothing without a restaurant", () => {
    const { container } = render(<MenuRestorePanel restaurantId={null} />);
    expect(container.textContent).toBe("");
  });
});
