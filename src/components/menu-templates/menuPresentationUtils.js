import { isAddedMenuLayout } from "./menuLayouts.js";
/**
 * Shared helpers for data-driven menu templates (no presentation markup).
 */

import { useEffect, useState } from "react";

/**
 * True for iPad-range viewports (768–1024px). Independent of the page-level
 * `isMobile` hook (900px cutoff) so templates can apply a distinct spacing
 * tier for tablets instead of inheriting phone or desktop spacing.
 */
export function useIsTabletRange(min = 768, max = 1024) {
  const [isTablet, setIsTablet] = useState(
    typeof window !== "undefined" ? window.innerWidth >= min && window.innerWidth <= max : false
  );
  useEffect(() => {
    function onResize() {
      setIsTablet(window.innerWidth >= min && window.innerWidth <= max);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [min, max]);
  return isTablet;
}

export function normalizeMenuStyle(raw) {
  const s = String(raw || "").toLowerCase().trim();
  // v2-v10: retired boutique layouts. Numeric keys kept recognizable (so old
  // links don't 404-equivalent) but no longer carry their old word aliases —
  // those words now point at the current concept variants below.
  if (s === "v2") return "v2";
  if (s === "v3") return "v3";
  if (s === "v4") return "v4";
  if (s === "v5") return "v5";
  if (s === "v6") return "v6";
  if (s === "v7") return "v7";
  if (s === "v8") return "v8";
  if (s === "v9") return "v9";
  if (s === "v10") return "v10";
  if (s === "v11" || s === "editorial-refresh") return "v11";
  if (s === "v12" || s === "editorial-dark" || s === "modern-dark" || s === "dark") return "v12";
  if (s === "v13" || s === "steakhouse" || s === "fine-dining" || s === "editorial-steakhouse") return "v13";
  if (s === "v14" || s === "qsr" || s === "fast-casual" || s === "quick-service") return "v14";
  if (s === "v15" || s === "casual" || s === "family-diner" || s === "family" || s === "diner") return "v15";
  if (s === "v16" || s === "brand-tint" || s === "brandtint" || s === "tinted") return "v16";
  // Alias "fine" only — do not steal "fine-dining" (maps to Steakhouse v13).
  if (s === "v17" || s === "fine") return "v17";
  if (s === "v1" || s === "classic") return "v1";
  // 2026-11-28 (plan 83 D2): v18–v29, see menuLayouts.js.
  if (isAddedMenuLayout(s)) return s;
  return "v1";
}

/**
 * Map style IDs to the template routed by PublicMenuMainContent.
 * Gallery IDs v12–v15 keep their own boutique layouts.
 * v16 Brand Tint uses Classic layout (shell tint applied outside).
 * v17 Fine keeps FineMenuTemplate.
 * Legacy boutique IDs (v2–v10) map onto the nearest gallery layout.
 */
export function resolveTemplateMenuStyle(raw) {
  const style = normalizeMenuStyle(raw);
  if (style === "v16") return "v1";
  // Legacy IDs → current gallery layouts
  if (style === "v4" || style === "v6" || style === "v10") return "v13"; // upscale / bistro → Steakhouse
  if (style === "v7") return "v12"; // chalkboard street → Modern Dark family
  if (style === "v3" || style === "v2") return "v14"; // fast / truck → Fast Casual photo layout
  if (style === "v5") return "v15"; // family diner ID → Family Dining
  if (style === "v8") return "v15"; // rustic italian → Family Dining layout
  if (style === "v9") return "v14"; // modern asian → Fast Casual photo layout
  if (style === "v11") return "v1";
  return style;
}

/**
 * Initials shown in the logo placeholder when a restaurant has no logo image.
 * First letters of the first two words; for a single-word name, the first
 * two letters of that word.
 */
const LEADING_ARTICLE_RE = /^(the|a|an)\s+/i;

export function getRestaurantInitials(name) {
  const cleaned = String(name || "").trim().replace(LEADING_ARTICLE_RE, "");
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return "";
}

/** Optional hero visual — populated when backend sends URLs; otherwise templates use gradient fallback. */
export function pickHeroImageUrl(menuPayload) {
  if (!menuPayload || typeof menuPayload !== "object") return null;
  return (
    menuPayload.hero_image_url ||
    menuPayload.cover_image_url ||
    menuPayload.banner_image_url ||
    menuPayload.hero_image ||
    null
  );
}

/** Trailing action column on editorial menu rows — header icons use the same grid. */
export const MENU_ROW_OUTER_GAP = 10;
export const MENU_ROW_ICON_GAP = 10;
export const MENU_ROW_HEADER_ICON_GAP = 10;
/** Keeps like/share from clipping past the right screen edge on narrow viewports. */
export const MENU_ROW_ACTIONS_INSET_RIGHT = 6;
export const MENU_ROW_ICON_SIZE = 28;
export const MENU_ROW_PRICE_MIN_WIDTH = 56;

/**
 * Phone-width menus need a denser row: stacked title/price + icons, smaller gaps.
 * Independent of page-level isMobile cutoffs (often 900px).
 */
export function useIsNarrowMenuViewport(max = 640) {
  const [isNarrow, setIsNarrow] = useState(
    typeof window !== "undefined" ? window.innerWidth <= max : false
  );
  useEffect(() => {
    function onResize() {
      setIsNarrow(window.innerWidth <= max);
    }
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [max]);
  return isNarrow;
}

/** Spacing + layout mode for public menu item / header action rows. */
export function resolveMenuRowSpacing(isNarrow = false) {
  if (isNarrow) {
    return {
      outerGap: 8,
      iconGap: 6,
      headerIconGap: 6,
      actionsInsetRight: 4,
      priceMinWidth: 44,
      stackTitleAndActions: true,
    };
  }
  return {
    outerGap: MENU_ROW_OUTER_GAP,
    iconGap: MENU_ROW_ICON_GAP,
    headerIconGap: MENU_ROW_HEADER_ICON_GAP,
    actionsInsetRight: MENU_ROW_ACTIONS_INSET_RIGHT,
    priceMinWidth: MENU_ROW_PRICE_MIN_WIDTH,
    stackTitleAndActions: false,
  };
}

