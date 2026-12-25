import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import MenuWorksheet from "../MenuWorksheet.jsx";

// Static render: checks the row markup only (no effects run).
const rows = [{ id: 1, item_name: "Wings", ck_menu_item_id: 55 }];
const sections = [];
const html = () => renderToStaticMarkup(<MenuWorksheet rows={rows} sections={sections} onChange={() => {}} onSave={() => {}} onPublish={() => {}} restaurantId={7} menuId={3} />);

describe("Menu Worksheet food info link (R-043)", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("links a CK row to Food Information with its restaurant and item, in a new tab, when the flag is on", () => {
    vi.stubEnv("VITE_R043_FOOD_INTELLIGENCE", "true");
    const out = html();
    expect(out).toContain('href="/operator/food-intelligence?restaurant=7&amp;item=55"');
    expect(out).toContain('data-testid="worksheet-row-food-info"');
    expect(out).toContain('target="_blank"');
  });
  it("shows no link when the flag is off", () => {
    vi.stubEnv("VITE_R043_FOOD_INTELLIGENCE", "");
    expect(html()).not.toContain("worksheet-row-food-info");
  });
});
