/**
 * 2026-11-29 · Machine-readable menus (Andre). Invisible identifiers on every rendered menu, standard or
 * composed. Uses only identifiers that already exist and are already public in Menuply URLs; it creates none.
 *
 * Item ref follows the existing MenuItemIdentityContract (lib/menuItemIdentity.js):
 *   ck:123    menu_item_id 123 (Common Knowledge dish), resolves at /menu-items/123
 *   cmi:45    franchise canonical dish, resolves at /menu-items/cmi:45
 * A dish without a menu_item_id gets no ref; none is invented. These are today's ids, not the internal
 * universal ids (plan 83 K). Changing the scheme later changes only this function.
 *
 * menuVersion() is a content fingerprint: it changes when sections, dishes, names or prices change.
 */
import { getNormalizedMenuItemId, parseMenuItemRouteId } from "./menuItemIdentity.js";

const id = (v) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

/** The existing route id for a dish ("123" or "cmi:45"), or null. */
export function itemRouteId(item) {
  return parseMenuItemRouteId(getNormalizedMenuItemId(item))?.routeId || null;
}

export function itemRef(item) {
  const routeId = itemRouteId(item);
  if (!routeId) return null;
  return routeId.startsWith("cmi:") ? routeId : `ck:${routeId}`;
}

/** Same anchor the dish card already sets (shareUtils.menuItemDomId). */
export function itemAnchor(item) {
  const raw = getNormalizedMenuItemId(item);
  return raw == null || raw === "" ? null : `menu-item-${raw}`;
}

function fnv1a(text, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

export function menuVersion(sections) {
  const text = JSON.stringify(
    (Array.isArray(sections) ? sections : []).map((s) => [
      String(s?.title || s?.name || ""),
      (s?.items || []).map((i) => [itemRef(i), String(i?.name || ""), String(i?.price_display ?? i?.price ?? i?.price_cents ?? i?.price_minor_units ?? "")]),
    ])
  );
  return `v1-${fnv1a(text, 0x811c9dc5)}${fnv1a(text, 0x01234567)}`;
}

/**
 * Composition manifest: where every dish sits on every page of a laid-out composition.
 * Coordinates are in the composition's design units (page width 1200 or 390), origin top-left.
 * layout = the result of layoutMenu().
 */
export function buildManifest({ layout, variant, compositionId, restaurantId, menuId, version }) {
  return {
    format: "menuply.manifest/1",
    restaurant_id: id(restaurantId),
    menu_id: id(menuId),
    menu_version: version,
    composition_id: compositionId || null,
    unit: "design",
    pages: (layout?.pages || []).map((page, n) => ({
      page_id: `${compositionId || "menu"}:${version}:p${n + 1}`,
      width: variant?.w || null,
      height: Math.round(page.h),
      items: page.blocks
        .filter((b) => b.kind === "item")
        .map((b) => ({ ref: itemRef(b.item), x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w), h: Math.round(b.h) })),
    })),
  };
}
