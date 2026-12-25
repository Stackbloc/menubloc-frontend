/**
 * 2026-11-29 (plan 83 P1): shared composition layout. Pure JS (no DOM, no React) so the web (P2) and the app
 * (P3, copied) place menu content the same way. The renderer passes a `measure` function; defaultMeasure is
 * an estimate for tests and as a first pass.
 *
 * layoutMenu({ variant, sections, measure, maxPages }) → { pages, fallback }
 *   variant   composition.variants.desktop | .mobile
 *   sections  [{ title, items: [{ id, name, description, price }] }]  (already filtered)
 *   pages     [{ template, h, blocks: [{ regionId, column, x, y, w, h, kind, sectionIndex, item? }] }]
 *   fallback  null | "no_region" | "item_too_tall" | "too_long"  (non-null: show the Standard menu)
 * Items are never dropped or shortened: what doesn't fit moves to the next column, region or page.
 * A category heading (and its shared note) is placed once, never repeated on the next column or page.
 */

export const MAX_PAGES = 30;
const ITEM_GAP = 14;
const SECTION_GAP = 18;

const lines = (text, size, width) => Math.max(1, Math.ceil((String(text || "").length * size * 0.52) / width));

export function defaultMeasure(kind, data, width, { mobile = false } = {}) {
  const name = mobile ? 16 : 20;
  const desc = mobile ? 13 : 16;
  if (kind === "heading") {
    const note = data.description ? lines(data.description, desc, width) * desc * 1.45 + 12 : 0;
    return Math.round(lines(data.title, name * 1.4, width) * name * 1.8 + 8 + note);
  }
  const priceRoom = data.price ? 80 : 0;
  let h = lines(data.name, name, Math.max(80, width - priceRoom)) * name * 1.3;
  if (data.description) h += lines(data.description, desc, width) * desc * 1.4 + 4;
  return Math.round(h);
}

/** Largest size from `size` down to `minSize` at which text fits the box; fits=false if even the floor doesn't. */
export function fitText(text, { w, h }, { size, minSize }) {
  for (let s = size; s >= minSize; s -= 1) {
    if (lines(text, s, w) * s * 1.2 <= h) return { size: s, fits: true };
  }
  return { size: minSize, fits: false };
}

function regionsOf(page) {
  return (page?.layers || []).filter((l) => l.type === "region");
}

export function layoutMenu({ variant, sections, measure, maxPages = MAX_PAGES }) {
  const mobile = variant?.w === 390;
  const size = measure || ((kind, data, width) => defaultMeasure(kind, data, width, { mobile }));
  const interior = variant?.pages?.interior;
  const continuation = variant?.pages?.continuation || interior;
  if (!regionsOf(interior).length || !regionsOf(continuation).length) return { pages: [], fallback: "no_region" };

  const pages = [];
  let page = null;
  let regions = [];
  let regionAt = 0;
  let column = 0;
  let used = 0;

  const addPage = () => {
    const template = pages.length ? "continuation" : "interior";
    const source = pages.length ? continuation : interior;
    page = { template, h: source.h, blocks: [] };
    pages.push(page);
    regions = regionsOf(source);
    regionAt = 0;
    column = 0;
    used = 0;
  };
  const region = () => regions[regionAt];
  const columnWidth = () => {
    const r = region();
    const cols = r.columns || 1;
    return (r.w - (cols - 1) * (r.gap ?? 32)) / cols;
  };
  const room = () => (page.h === "flow" ? Infinity : region().h) - used;
  const nextColumn = () => {
    used = 0;
    column += 1;
    if (column < (region().columns || 1)) return true;
    column = 0;
    regionAt += 1;
    if (regionAt < regions.length) return true;
    if (pages.length >= maxPages) return false;
    addPage();
    return true;
  };
  const place = (kind, h, extra) => {
    const r = region();
    const w = columnWidth();
    page.blocks.push({ regionId: r.id, column, x: r.x + column * (w + (r.gap ?? 32)), y: r.y + used, w, h, kind, ...extra });
    used += h;
  };

  addPage();
  for (let s = 0; s < (sections || []).length; s++) {
    const section = sections[s];
    const items = section?.items || [];
    if (!items.length) continue;
    let headed = false;
    let i = 0;
    while (i < items.length) {
      const w = columnWidth();
      const gapBefore = used > 0 ? (headed ? ITEM_GAP : SECTION_GAP) : 0;
      const headingH = headed ? 0 : size("heading", section, w);
      const itemH = size("item", items[i], w);
      const need = gapBefore + headingH + (headingH ? ITEM_GAP : 0) + itemH;
      if (need > room()) {
        // An empty column that still can't hold one heading + one item never will.
        if (used === 0) return { pages, fallback: "item_too_tall" };
        if (!nextColumn()) return { pages, fallback: "too_long" };
        continue;
      }
      used += gapBefore;
      if (!headed) {
        place("heading", headingH, { sectionIndex: s, title: section.title });
        used += ITEM_GAP;
        headed = true;
      }
      place("item", itemH, { sectionIndex: s, item: items[i] });
      i += 1;
    }
  }
  if (page.h === "flow") page.h = Math.round(Math.max(...regions.map((r) => r.y)) + used + 24);
  return { pages, fallback: null };
}
