// 2026-11-29 (plan 83 P1)
import { describe, expect, it } from "vitest";
import { layoutMenu, fitText } from "./layout.js";

const region = { type: "region", id: "main", x: 100, y: 100, w: 1000, h: 1600, columns: 2, gap: 40 };
const desktop = { w: 1200, pages: { interior: { h: 1800, layers: [region] } } };
const mobile = { w: 390, pages: { interior: { h: "flow", layers: [{ type: "region", id: "main", x: 16, y: 100, w: 358 }] } } };
const menu = (sections, per) =>
  Array.from({ length: sections }, (_, s) => ({
    title: `Section ${s}`,
    items: Array.from({ length: per }, (_, i) => ({ id: s * 1000 + i, name: `Dish ${i} with a fairly long name`, description: "Fresh and good. ".repeat(3), price: "$9.50" })),
  }));
const itemsOf = (r) => r.pages.flatMap((p) => p.blocks).filter((b) => b.kind === "item");

describe("layoutMenu", () => {
  it("places every item once, in order, over several pages, inside the region", () => {
    const r = layoutMenu({ variant: desktop, sections: menu(8, 40) });
    expect(r.fallback).toBeNull();
    expect(r.pages.length).toBeGreaterThan(1);
    expect(itemsOf(r).map((b) => b.item.id)).toEqual(menu(8, 40).flatMap((s) => s.items.map((i) => i.id)));
    for (const b of r.pages.flatMap((p) => p.blocks)) expect(b.y + b.h).toBeLessThanOrEqual(region.y + region.h);
  });

  it("never leaves a heading at the bottom of a column", () => {
    const r = layoutMenu({ variant: desktop, sections: menu(30, 3) });
    for (const p of r.pages) {
      p.blocks.forEach((b, i) => {
        if (b.kind === "heading") expect(p.blocks[i + 1]).toMatchObject({ kind: "item", column: b.column, regionId: b.regionId });
      });
    }
  });

  it("shows each category heading once, even when the category runs over columns and pages", () => {
    const r = layoutMenu({ variant: desktop, sections: menu(3, 60) });
    expect(r.pages.length).toBeGreaterThan(1);
    const headings = r.pages.flatMap((p) => p.blocks).filter((b) => b.kind === "heading");
    expect(headings.map((b) => b.sectionIndex)).toEqual([0, 1, 2]);
    expect(itemsOf(r)).toHaveLength(180);
  });

  it("makes room for a category's shared note", () => {
    const [plain] = menu(1, 1);
    const height = (section) => layoutMenu({ variant: desktop, sections: [section] }).pages[0].blocks[0].h;
    expect(height({ ...plain, description: "Ask your server about allergens. ".repeat(6) })).toBeGreaterThan(height(plain));
  });

  it("mobile is one flowing page", () => {
    const r = layoutMenu({ variant: mobile, sections: menu(6, 40) });
    expect(r.pages).toHaveLength(1);
    expect(r.pages[0].h).toBeGreaterThan(5000);
    expect(itemsOf(r)).toHaveLength(240);
  });

  it("asks for the Standard menu when it can't fit", () => {
    expect(layoutMenu({ variant: desktop, sections: menu(40, 40), maxPages: 3 }).fallback).toBe("too_long");
    const tiny = { w: 1200, pages: { interior: { h: 200, layers: [{ ...region, h: 40 }] } } };
    expect(layoutMenu({ variant: tiny, sections: menu(1, 1) }).fallback).toBe("item_too_tall");
    expect(layoutMenu({ variant: { w: 1200, pages: {} }, sections: menu(1, 1) }).fallback).toBe("no_region");
  });

  it("shrinks long text only to the floor", () => {
    expect(fitText("Joe's", { w: 600, h: 100 }, { size: 48, minSize: 24 })).toEqual({ size: 48, fits: true });
    expect(fitText("A".repeat(400), { w: 200, h: 40 }, { size: 48, minSize: 24 })).toEqual({ size: 24, fits: false });
  });
});
