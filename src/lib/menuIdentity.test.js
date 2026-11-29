// 2026-11-29 · machine-readable menus
import { describe, expect, it } from "vitest";
import { buildManifest, itemRef, menuVersion } from "./menuIdentity.js";
import { layoutMenu } from "./menuComposition/layout.js";
import { buildMenuJsonLd } from "./seo/jsonLdBuilders.js";

const sections = [{ title: "Mains", items: [{ menu_item_id: 5, name: "Ramen", price: 12 }, { menu_item_id: "cmi:8", name: "Soda", price: 3 }, { id: 9, name: "No identity", price: 1 }] }];

describe("menu identity", () => {
  it("follows the existing item identity contract and invents nothing", () => {
    expect(sections[0].items.map(itemRef)).toEqual(["ck:5", "cmi:8", null]);
    expect(itemRef({ name: "no id" })).toBeNull();
  });

  it("changes the version only when the menu content changes", () => {
    expect(menuVersion(sections)).toBe(menuVersion(JSON.parse(JSON.stringify(sections))));
    const repriced = [{ ...sections[0], items: [{ ...sections[0].items[0], price: 13 }, ...sections[0].items.slice(1)] }];
    expect(menuVersion(repriced)).not.toBe(menuVersion(sections));
  });

  it("lists every placed dish with its box on its page", () => {
    const variant = { w: 390, pages: { interior: { h: "flow", layers: [{ type: "region", id: "main", x: 16, y: 40, w: 358 }] } } };
    const m = buildManifest({ layout: layoutMenu({ variant, sections }), variant, compositionId: "c-1", restaurantId: 7, menuId: 9, version: menuVersion(sections) });
    expect(m).toMatchObject({ format: "menuply.manifest/1", restaurant_id: 7, menu_id: 9 });
    expect(m.pages[0].items.map((i) => i.ref)).toEqual(["ck:5", "cmi:8", null]);
    for (const i of m.pages[0].items) expect(i.x >= 16 && i.w === 358 && i.h > 0).toBe(true);
  });

  it("puts identifiers and item addresses in the menu JSON-LD", () => {
    const ld = buildMenuJsonLd(sections, { id: 7, name: "Test", slug: "test", city: "Los Angeles", state: "CA" });
    const [first] = ld.hasMenuSection[0].hasMenuItem;
    expect(first.identifier).toBe("ck:5");
    expect(first.url.endsWith("/menu-items/5")).toBe(true);
    expect(first["@id"].endsWith("#menu-item-5")).toBe(true);
    expect(ld.version).toBe(menuVersion(sections));
    expect(ld.identifier).toBe("restaurant:7");
  });
});
